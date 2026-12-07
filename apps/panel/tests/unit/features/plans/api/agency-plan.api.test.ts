import { beforeEach, describe, expect, it, vi } from 'vitest';
import { plan } from '@tests/fixtures';

type Call = [string, ...unknown[]];
let calls: Call[] = [];
let response: { data: unknown; error: unknown } = { data: null, error: null };

/** Un constructor de consultas que anota cada paso y se resuelve con `response` al pedir `maybeSingle`. */
const builder: Record<string, unknown> = {};
for (const step of ['select', 'eq', 'order']) {
  builder[step] = (...args: unknown[]) => {
    calls.push([step, ...args]);
    return builder;
  };
}
builder.maybeSingle = () => Promise.resolve(response);

vi.mock('@/shared/api/supabase', () => ({
  supabase: {
    from: (table: string) => {
      calls.push(['from', table]);
      return builder;
    },
  },
}));

import { agencyPlan } from '@/features/plans/api/plans.api';

beforeEach(() => {
  calls = [];
  response = { data: null, error: null };
});

describe('un plan de la agencia', () => {
  it('lo pide por id y por agencia, con su agencia y sus fechas en orden', async () => {
    const p = plan('Comuna 13', []);
    response = { data: p, error: null };
    expect(await agencyPlan('ag-1', 'p-1')).toBe(p);
    expect(calls).toEqual([
      ['from', 'plans'],
      ['select', '*, agencies(*), plan_dates(*)'],
      ['eq', 'id', 'p-1'],
      ['eq', 'agency_id', 'ag-1'],
      ['order', 'fecha', { ascending: true, referencedTable: 'plan_dates' }],
    ]);
  });

  it('un plan que no existe o es de otra agencia es null', async () => {
    expect(await agencyPlan('ag-1', 'p-1')).toBeNull();
  });

  it('un id que no es un uuid (una dirección escrita a mano) también es null, no un error', async () => {
    response = { data: null, error: { code: '22P02', message: 'invalid input syntax for type uuid: "hola"' } };
    expect(await agencyPlan('ag-1', 'hola')).toBeNull();
  });

  it('cualquier otro error se propaga', async () => {
    const error = { code: '42501', message: 'permission denied' };
    response = { data: null, error };
    await expect(agencyPlan('ag-1', 'p-1')).rejects.toBe(error);
  });
});
