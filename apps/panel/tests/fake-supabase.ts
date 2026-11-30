/**
 * Supabase falso para probar la capa de datos sin red: registra en `recorded` lo que el panel le manda.
 * Uso: `vi.mock('@/shared/api/supabase', () => import('@tests/fake-supabase'))` y `beforeEach(reset)`.
 */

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
};

export function reset(): void {
  recorded.insert = recorded.update = recorded.upsert = recorded.upsertOptions = null;
  recorded.select = '';
  recorded.eq = [];
  recorded.rpc = [];
  recorded.table = '';
  recorded.rpcResponse = { data: null, error: null };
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
};
