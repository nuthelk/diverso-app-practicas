import { describe, expect, it } from 'vitest';
import { pageOf } from '@/features/plan-insights/model/pager';

const rows = Array.from({ length: 22 }, (_, i) => i + 1);

describe('paginación de compradores', () => {
  it('la primera página trae las primeras filas y dice cuáles son', () => {
    expect(pageOf(rows, 1, 7)).toEqual({ rows: [1, 2, 3, 4, 5, 6, 7], page: 1, pages: 4, from: 1, to: 7, total: 22 });
  });

  it('la última página trae las que quedan', () => {
    expect(pageOf(rows, 4, 7)).toMatchObject({ rows: [22], page: 4, from: 22, to: 22 });
  });

  it('una página fuera de rango se acota a la primera o a la última', () => {
    expect(pageOf(rows, 0, 7).page).toBe(1);
    expect(pageOf(rows, 99, 7).page).toBe(4);
  });

  it('sin filas hay una página vacía y «0–0»', () => {
    expect(pageOf([], 1, 7)).toEqual({ rows: [], page: 1, pages: 1, from: 0, to: 0, total: 0 });
  });
});
