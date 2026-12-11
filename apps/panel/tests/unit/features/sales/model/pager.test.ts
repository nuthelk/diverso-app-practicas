import { describe, expect, it } from 'vitest';
import { paginate } from '@/features/sales/model/pager';

const rows = Array.from({ length: 25 }, (_, i) => i + 1);

describe('paginar', () => {
  it('devuelve las filas de la página pedida y el tramo que muestra («1–10 de 25»)', () => {
    const first = paginate(rows, 0, 10);
    expect(first.items).toEqual(rows.slice(0, 10));
    expect(first).toMatchObject({ page: 0, pages: 3, from: 1, to: 10, total: 25 });

    const last = paginate(rows, 2, 10);
    expect(last.items).toEqual([21, 22, 23, 24, 25]);
    expect(last).toMatchObject({ page: 2, from: 21, to: 25, total: 25 });
  });

  it('una página fuera de rango se acerca a la más cercana (las filas pueden bajar al filtrar o recargar)', () => {
    expect(paginate(rows, 9, 10).page).toBe(2);
    expect(paginate(rows, -3, 10).page).toBe(0);
  });

  it('sin filas hay una sola página vacía y el tramo es 0–0', () => {
    expect(paginate([], 0, 10)).toEqual({ items: [], page: 0, pages: 1, from: 0, to: 0, total: 0 });
  });

  it('una lista que cabe en una página no se parte', () => {
    expect(paginate([1, 2, 3], 0, 10)).toMatchObject({ items: [1, 2, 3], pages: 1, from: 1, to: 3, total: 3 });
  });
});
