/**
 * Supabase falso para probar la capa de datos sin red: registra en `recorded` lo que el panel le manda.
 * Uso: `vi.mock('@/shared/api/supabase', () => import('@tests/fake-supabase'))` y `beforeEach(reset)`.
 */
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

/** Lo que devuelve `supabase.functions.invoke`: el cuerpo de un 2xx o el error, como lo entrega supabase-js. */
export interface InvokeResult {
  data: unknown;
  error: unknown;
}

/** Registro de lo que el panel le manda a Supabase. */
export const recorded = {
  insert: null as unknown,
  update: null as unknown,
  upsert: null as unknown,
  upsertOptions: null as unknown,
  select: '' as string,
  eq: [] as [string, unknown][],
  table: '',
  rpc: [] as [string, unknown][],
  rpcResponse: { data: null as unknown, error: null as unknown },
  /** Cada llamada a una Edge Function: su nombre y el cuerpo que se mandó. */
  invoke: [] as [string, unknown][],
  /** Respuestas de las Edge Functions, en orden: cada llamada toma la primera (sin respuestas, un 200 con `null`). */
  invokeResponses: [] as InvokeResult[],
};

export function reset(): void {
  recorded.insert = recorded.update = recorded.upsert = recorded.upsertOptions = null;
  recorded.select = '';
  recorded.eq = [];
  recorded.rpc = [];
  recorded.table = '';
  recorded.rpcResponse = { data: null, error: null };
  recorded.invoke = [];
  recorded.invokeResponses = [];
}

/** Un 2xx de la función con este cuerpo JSON. */
export function functionOk(data: unknown): InvokeResult {
  return { data, error: null };
}

/**
 * Un no-2xx: supabase-js no lee el cuerpo, devuelve un `FunctionsHttpError` con la respuesta en `context`. Las
 * funciones de Diverso responden `{ error, mensaje }`; el gateway (401 sin sesión) responde con su propio cuerpo.
 */
export function functionHttpError(status: number, body?: unknown): InvokeResult {
  const response = new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
  return { data: null, error: new FunctionsHttpError(response) };
}

/** Sin conexión: el `fetch` ni siquiera llegó (supabase-js devuelve un `FunctionsFetchError`). */
export function functionNetworkError(): InvokeResult {
  return { data: null, error: new FunctionsFetchError(new TypeError('Failed to fetch')) };
}

const chain: Record<string, unknown> = {};
const result = () => Promise.resolve({ data: { id: 'plan-1' }, error: null });
chain.insert = (row: unknown) => {
  recorded.insert = row;
  return { select: () => ({ single: result }) };
};
chain.update = (row: unknown) => {
  recorded.update = row;
  return {
    eq: (col: string, val: unknown) => {
      recorded.eq.push([col, val]);
      return Promise.resolve({ error: null });
    },
  };
};
chain.select = (columns: string) => {
  recorded.select = columns;
  return { eq: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) }) };
};
chain.upsert = (row: unknown, options: unknown) => {
  recorded.upsert = row;
  recorded.upsertOptions = options;
  return Promise.resolve({ error: null });
};

export const supabase = {
  from: (table: string) => {
    recorded.table = table;
    return chain;
  },
  rpc: (name: string, args: unknown) => {
    recorded.rpc.push([name, args]);
    return Promise.resolve(recorded.rpcResponse);
  },
  functions: {
    invoke: (name: string, options: { body?: unknown } = {}) => {
      recorded.invoke.push([name, options.body]);
      return Promise.resolve(recorded.invokeResponses.shift() ?? functionOk(null));
    },
  },
};
