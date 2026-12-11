import { describe, expect, it } from 'vitest';
import { filledStars, timeAgo, reviewsForDisplay, plansRating } from '@/features/overview/model/reviews';
import type { RecentReview } from '@/features/overview/model/attendees';

/** Martes 3-nov-2026, 12:00 en Bogotá. */
const TUESDAY = new Date(Date.UTC(2026, 10, 3, 17, 0, 0));

describe('haceCuanto', () => {
  it.each([
    ['2026-11-03T15:00:00Z', 'hoy'],
    ['2026-11-02T20:00:00Z', 'ayer'],
    ['2026-10-31T20:00:00Z', 'hace 3 días'],
    ['2026-10-27T20:00:00Z', 'hace 7 días'],
    ['2026-10-20T20:00:00Z', 'hace 2 semanas'],
    ['2026-10-07T20:00:00Z', 'hace 3 semanas'],
    ['2026-09-01T20:00:00Z', 'hace 2 meses'],
    ['2025-09-01T20:00:00Z', 'hace 1 año'],
  ])('%s → %s', (iso, expected) => {
    expect(timeAgo(iso, TUESDAY)).toBe(expected);
  });

  it('cuenta el día de Bogotá: 21:00 de ayer allá ya es "ayer" aunque en UTC sea hoy', () => {
    expect(timeAgo('2026-11-03T02:00:00Z', TUESDAY)).toBe('ayer'); // lunes 21:00 en Bogotá
  });

  it('una fecha futura (reloj desfasado) cuenta como hoy', () => {
    expect(timeAgo('2026-11-09T12:00:00Z', TUESDAY)).toBe('hoy');
  });
});

describe('estrellasLlenas', () => {
  it('redondea y se queda entre 0 y 5', () => {
    expect([5, 4.6, 3.2, 0, -1, 9].map(filledStars)).toEqual([5, 5, 3, 0, 0, 5]);
  });
});

describe('plansRating · la calificación general desde los planes', () => {
  it('promedio ponderado por la cantidad de reseñas de cada plan, y el total de reseñas', () => {
    expect(
      plansRating([
        { rating_promedio: 5, reviews_count: 1 },
        { rating_promedio: 4, reviews_count: 3 },
      ]),
    ).toEqual({ average: 4.25, count: 4 });
  });

  it('los planes sin reseñas no pesan', () => {
    expect(plansRating([{ rating_promedio: 0, reviews_count: 0 }, { rating_promedio: 4.8, reviews_count: 124 }])).toEqual({ average: 4.8, count: 124 });
  });

  it('sin reseñas en ningún plan no hay calificación', () => {
    expect(plansRating([{ rating_promedio: 0, reviews_count: 0 }])).toBeNull();
    expect(plansRating([])).toBeNull();
  });
});

describe('resenasParaMostrar', () => {
  const r = (partial: Partial<RecentReview> = {}): RecentReview => ({
    calificacion: 5,
    comentario: 'Todo muy bien',
    nombre_corto: 'Laura V.',
    plan_titulo: 'Río Claro 2 días con hospedaje',
    created_at: '2026-11-02T20:00:00Z',
    ...partial,
  });

  it('estrellas, texto, quién, plan y hace cuánto', () => {
    expect(reviewsForDisplay([r()], TUESDAY)).toEqual([
      {
        stars: 5,
        text: 'Todo muy bien',
        name: 'Laura V.',
        plan: 'Río Claro 2 días con hospedaje',
        when: 'ayer',
        date: '2026-11-02',
      },
    ]);
  });

  it('con id (la lista completa de reseñas) lo conserva para usarlo de llave', () => {
    expect(reviewsForDisplay([{ ...r(), id: 'r-1' }], TUESDAY)[0].id).toBe('r-1');
  });

  it('la fecha es el día de Bogotá: 21:00 de ayer allá ya cuenta como ayer', () => {
    expect(reviewsForDisplay([r({ created_at: '2026-11-03T02:00:00Z' })], TUESDAY)[0].date).toBe('2026-11-02');
  });

  it('sin comentario (o solo espacios) muestra solo las estrellas', () => {
    expect(reviewsForDisplay([r({ comentario: null })], TUESDAY)[0].text).toBeNull();
    expect(reviewsForDisplay([r({ comentario: '   ' })], TUESDAY)[0].text).toBeNull();
  });

  it('sin reseñas, lista vacía', () => {
    expect(reviewsForDisplay([], TUESDAY)).toEqual([]);
  });
});
