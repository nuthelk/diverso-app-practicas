import { describe, expect, it } from 'vitest';
import { paginate } from '@/shared/lib/pagination';

const rows = Array.from({ length: 25 }, (_, i) => i + 1);
const buyers = Array.from({ length: 22 }, (_, i) => i + 1);

describe('paginar', () => {
  it('devuelve las filas de la página pedida y el tramo que muestra («1–10 de 25»)', () => {
    const first = paginate(rows, 1, 10);
    expect(first.items).toEqual(rows.slice(0, 10));
    expect(first).toMatchObject({ page: 1, pages: 3, from: 1, to: 10, total: 25 });

    const last = paginate(rows, 3, 10);
    expect(last.items).toEqual([21, 22, 23, 24, 25]);
    expect(last).toMatchObject({ page: 3, from: 21, to: 25, total: 25 });
  });

  it('la primera página trae las primeras filas y dice cuáles son', () => {
    expect(paginate(buyers, 1, 7)).toEqual({ items: [1, 2, 3, 4, 5, 6, 7], page: 1, pages: 4, from: 1, to: 7, total: 22 });
  });

  it('la última página trae las que quedan', () => {
    expect(paginate(buyers, 4, 7)).toMatchObject({ items: [22], page: 4, from: 22, to: 22 });
  });

  it('una página fuera de rango se acerca a la más cercana (las filas pueden bajar al filtrar o recargar)', () => {
    expect(paginate(rows, 9, 10).page).toBe(3);
    expect(paginate(rows, -3, 10).page).toBe(1);
    expect(paginate(buyers, 0, 7).page).toBe(1);
    expect(paginate(buyers, 99, 7).page).toBe(4);
  });

  it('sin filas hay una sola página vacía y el tramo es 0–0', () => {
    expect(paginate([], 1, 10)).toEqual({ items: [], page: 1, pages: 1, from: 0, to: 0, total: 0 });
  });

  it('una lista que cabe en una página no se parte', () => {
    expect(paginate([1, 2, 3], 1, 10)).toMatchObject({ items: [1, 2, 3], pages: 1, from: 1, to: 3, total: 3 });
  });
});
