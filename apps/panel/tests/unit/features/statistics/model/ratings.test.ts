import { describe, expect, it } from 'vitest';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import { ratingSummary, reviewsIn } from '@/features/statistics/model/ratings';

const review = (id: string, calificacion: number, plan_titulo = 'Río Claro', created_at = '2026-11-10T15:00:00Z'): AgencyReview => ({
  id,
  calificacion,
  comentario: null,
  nombre_corto: 'Ana M.',
  plan_titulo,
  created_at,
});

describe('reseñas del período', () => {
  it('por el día en que se escribió la reseña, en Bogotá', () => {
    const list = [
      review('a', 5, 'Río Claro', '2026-11-01T04:00:00Z'), // 31-oct 23:00 en Bogotá: fuera
      review('b', 4, 'Río Claro', '2026-11-01T05:00:00Z'), // 1-nov 00:00: dentro
      review('c', 3, 'Río Claro', '2026-12-01T04:59:00Z'), // 30-nov 23:59: dentro
      review('d', 2, 'Río Claro', '2026-12-01T05:00:00Z'), // 1-dic: fuera
    ];
    expect(reviewsIn(list, { from: '2026-11-01', to: '2026-11-30' }).map((r) => r.id)).toEqual(['b', 'c']);
  });
});

describe('calificaciones', () => {
  it('cuántas, el promedio y cuántas de cada estrella (de 5 a 1)', () => {
    const s = ratingSummary([review('a', 5), review('b', 5), review('c', 4), review('d', 3)]);
    expect(s.count).toBe(4);
    expect(s.average).toBe(4.25);
    expect(s.histogram).toEqual([
      { stars: 5, count: 2 },
      { stars: 4, count: 1 },
      { stars: 3, count: 1 },
      { stars: 2, count: 0 },
      { stars: 1, count: 0 },
    ]);
  });

  it('el plan mejor calificado (con al menos dos planes reseñados); a igual promedio, el de más reseñas', () => {
    const s = ratingSummary([
      review('a', 5, 'Santa Fe'),
      review('b', 4, 'Santa Fe'),
      review('c', 5, 'Guatapé'),
      review('d', 4, 'Guatapé'),
      review('e', 5, 'Guatapé'),
      review('f', 3, 'Río Claro'),
    ]);
    expect(s.best).toEqual({ title: 'Guatapé', average: 14 / 3, count: 3 });
    const tie = ratingSummary([review('a', 5, 'B'), review('b', 5, 'A'), review('c', 5, 'A')]);
    expect(tie.best).toEqual({ title: 'A', average: 5, count: 2 });
  });

  it('con un solo plan reseñado no hay «mejor calificado»', () => {
    expect(ratingSummary([review('a', 5), review('b', 4)]).best).toBeNull();
  });

  it('sin reseñas: sin promedio (no divide por cero) y todo en cero', () => {
    const s = ratingSummary([]);
    expect(s.count).toBe(0);
    expect(s.average).toBeNull();
    expect(s.best).toBeNull();
    expect(s.histogram.every((h) => h.count === 0)).toBe(true);
  });
});
