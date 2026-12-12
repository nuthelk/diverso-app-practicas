import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Lo que el panel le manda a Supabase (sin red) y lo que responde, página por página. */
const rec = vi.hoisted(() => ({
  calls: [] as [string, ...unknown[]][],
  pages: [] as { data: unknown; error: unknown }[],
}));

vi.mock('@/shared/api/supabase', () => ({
  supabase: {
    from: (table: string) => {
      rec.calls.push(['from', table]);
      const chain = {
        select: (columns: string) => (rec.calls.push(['select', columns]), chain),
        eq: (column: string, value: unknown) => (rec.calls.push(['eq', column, value]), chain),
        order: (column: string) => (rec.calls.push(['order', column]), chain),
        range: (from: number, to: number) => (rec.calls.push(['range', from, to]), Promise.resolve(rec.pages.shift())),
      };
      return chain;
    },
  },
}));

import { paidAdvances } from '@/features/admin/api/advances.api';

beforeEach(() => {
  rec.calls = [];
  rec.pages = [];
});

const row = (agency: string, amount: number) => ({ agency_id: agency, monto_a_pagar: amount });

describe('paidAdvances', () => {
  it('lee los anticipos ya dispersados (de prueba) y los pasa al modelo', async () => {
    rec.pages = [{ data: [row('ag-1', 1_200_000), row('ag-2', 850_000)], error: null }];

    expect(await paidAdvances()).toEqual([
      { agencyId: 'ag-1', amount: 1_200_000 },
      { agencyId: 'ag-2', amount: 850_000 },
    ]);
    expect(rec.calls).toContainEqual(['from', 'liquidaciones']);
    expect(rec.calls).toContainEqual(['select', 'agency_id, monto_a_pagar']);
    expect(rec.calls).toContainEqual(['eq', 'tipo', 'anticipo']);
    expect(rec.calls).toContainEqual(['eq', 'estado', 'pagada_prueba']);
  });

  it('sin anticipos devuelve una lista vacía', async () => {
    rec.pages = [{ data: null, error: null }];
    expect(await paidAdvances()).toEqual([]);
  });

  it('con más de mil sigue pidiendo páginas hasta que una viene corta, en un orden fijo', async () => {
    rec.pages = [
      { data: Array.from({ length: 1000 }, () => row('ag-1', 10)), error: null },
      { data: [row('ag-1', 5)], error: null },
    ];

    const payments = await paidAdvances();

    expect(payments).toHaveLength(1001);
    expect(rec.calls.filter((c) => c[0] === 'range')).toEqual([
      ['range', 0, 999],
      ['range', 1000, 1999],
    ]);
    expect(rec.calls).toContainEqual(['order', 'id']);
  });

  it('si falla la lectura, el error sube', async () => {
    rec.pages = [{ data: null, error: new Error('sin permisos') }];
    await expect(paidAdvances()).rejects.toThrow('sin permisos');
  });
});
