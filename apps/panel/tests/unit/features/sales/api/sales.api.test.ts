import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Cadena de la consulta de ventas que el panel le manda a Supabase (sin red). */
const rec = vi.hoisted(() => ({
  calls: [] as [string, ...unknown[]][],
  response: { data: [], error: null } as { data: unknown; error: unknown },
}));

vi.mock('@/shared/api/supabase', () => {
  const query: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'gte', 'lte', 'order', 'limit']) {
    query[method] = (...args: unknown[]) => {
      rec.calls.push([method, ...args]);
      return query;
    };
  }
  // La consulta se resuelve al hacerle await, como el builder de supabase-js.
  query.then = (resolve: (r: unknown) => void) => resolve(rec.response);
  return {
    supabase: {
      from: (table: string) => {
        rec.calls.push(['from', table]);
        return query;
      },
    },
  };
});

import { agencySales } from '@/features/sales/api/sales.api';

beforeEach(() => {
  rec.calls = [];
  rec.response = { data: [], error: null };
});

describe('ventas de la agencia', () => {
  it('sin «desde»: las últimas 200 creadas (lista de Ventas y Planes)', async () => {
    await agencySales('ag-1');
    expect(rec.calls).toEqual([
      ['from', 'agency_sales'],
      ['select', '*'],
      ['eq', 'agency_id', 'ag-1'],
      ['order', 'created_at', { ascending: false }],
      ['limit', 200],
    ]);
  });

  it('con «desde»: todas las de viajes desde esa fecha, sin el tope de 200 (Resumen del mes)', async () => {
    await agencySales('ag-1', '2026-10-01');
    expect(rec.calls).toContainEqual(['gte', 'fecha', '2026-10-01']);
    expect(rec.calls.some(([m]) => m === 'limit')).toBe(false);
    expect(rec.calls.some(([m]) => m === 'lte')).toBe(false);
  });

  it('con «desde» y «hasta»: los viajes del rango (extremos incluidos), sin tope (período del Resumen, fechas de Ventas)', async () => {
    await agencySales('ag-1', '2026-11-01', '2026-11-30');
    expect(rec.calls).toEqual([
      ['from', 'agency_sales'],
      ['select', '*'],
      ['eq', 'agency_id', 'ag-1'],
      ['lte', 'fecha', '2026-11-30'],
      ['gte', 'fecha', '2026-11-01'],
      ['order', 'created_at', { ascending: false }],
    ]);
  });

  it('solo «hasta»: conserva el orden y el tope de 200 de la lista de Ventas', async () => {
    await agencySales('ag-1', undefined, '2026-11-30');
    expect(rec.calls).toEqual([
      ['from', 'agency_sales'],
      ['select', '*'],
      ['eq', 'agency_id', 'ag-1'],
      ['lte', 'fecha', '2026-11-30'],
      ['order', 'created_at', { ascending: false }],
      ['limit', 200],
    ]);
  });

  it('devuelve las filas y propaga el error de la consulta', async () => {
    rec.response = { data: [{ booking_id: 'a' }], error: null };
    expect(await agencySales('ag-1', '2026-11-01', '2026-11-30')).toEqual([{ booking_id: 'a' }]);
    rec.response = { data: null, error: new Error('sin red') };
    await expect(agencySales('ag-1', '2026-11-01', '2026-11-30')).rejects.toThrow('sin red');
  });
});
