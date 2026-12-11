import { describe, expect, it } from 'vitest';
import {
  filterReviews,
  knownTotal,
  overallRating,
  replyCounts,
  shownLabel,
  unansweredCount,
  unansweredLabel,
  type PlanRating,
  type ReviewsSummary,
} from '@/features/reviews/model/summary';
import type { ReviewWithReply } from '@/features/reviews/model/replies';

const distribution = [
  { stars: 5, count: 104 },
  { stars: 4, count: 13 },
  { stars: 3, count: 5 },
  { stars: 2, count: 1 },
  { stars: 1, count: 1 },
];

const plans: PlanRating[] = [
  { title: 'Guatapé', average: 4.9, count: 60 },
  { title: 'Río Claro', average: 4.7, count: 64 },
];

describe('overallRating', () => {
  it('suma las reseñas y saca el promedio ponderado de la distribución', () => {
    const { total, average } = overallRating(distribution);
    expect(total).toBe(124);
    expect(average).toBeCloseTo((104 * 5 + 13 * 4 + 5 * 3 + 2 + 1) / 124, 6);
  });

  it('sin reseñas no hay promedio', () => {
    expect(overallRating(distribution.map((d) => ({ ...d, count: 0 })))).toEqual({ total: 0, average: null });
  });
});

describe('unansweredCount', () => {
  it('son las reseñas de todos los planes menos las respuestas publicadas', () => {
    expect(unansweredCount(plans, 120)).toBe(4);
  });

  it('nunca baja de cero (una respuesta llegó antes que el conteo de la reseña)', () => {
    expect(unansweredCount(plans, 130)).toBe(0);
  });
});

const summary = (partial: Partial<ReviewsSummary> = {}): ReviewsSummary => ({
  total: 124,
  average: 4.8,
  distribution,
  plans,
  reviews: 124,
  unanswered: 4,
  ...partial,
});

describe('replyCounts', () => {
  it('cuenta todas, sin responder y respondidas', () => {
    expect(replyCounts(summary())).toEqual({ all: 124, unanswered: 4, answered: 120 });
  });
});

const review = (id: string, plan: string, replied: boolean): ReviewWithReply => ({
  id,
  calificacion: 5,
  comentario: null,
  nombre_corto: 'Laura V.',
  plan_titulo: plan,
  created_at: '2026-10-01T20:00:00Z',
  reply: replied ? { text: 'Gracias', createdAt: '2026-10-02T20:00:00Z', editedAt: null } : null,
});

const list = [review('a', 'Guatapé', false), review('b', 'Guatapé', true), review('c', 'Río Claro', false), review('d', 'Río Claro', true)];
const ids = (rows: ReviewWithReply[]) => rows.map((r) => r.id);

describe('filterReviews', () => {
  it('sin filtros devuelve todas', () => {
    expect(ids(filterReviews(list, { plan: null, reply: 'all' }))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('por plan deja las de ese plan', () => {
    expect(ids(filterReviews(list, { plan: 'Río Claro', reply: 'all' }))).toEqual(['c', 'd']);
  });

  it('«sin responder» y «respondidas» miran la respuesta', () => {
    expect(ids(filterReviews(list, { plan: null, reply: 'unanswered' }))).toEqual(['a', 'c']);
    expect(ids(filterReviews(list, { plan: null, reply: 'answered' }))).toEqual(['b', 'd']);
  });

  it('los dos filtros se combinan', () => {
    expect(ids(filterReviews(list, { plan: 'Guatapé', reply: 'unanswered' }))).toEqual(['a']);
  });
});

describe('knownTotal', () => {
  it('sin filtros, todas', () => {
    expect(knownTotal(summary(), { plan: null, reply: 'all' })).toBe(124);
  });

  it('por respuesta, lo que dicen los conteos', () => {
    expect(knownTotal(summary(), { plan: null, reply: 'unanswered' })).toBe(4);
    expect(knownTotal(summary(), { plan: null, reply: 'answered' })).toBe(120);
  });

  it('por plan, las reseñas de ese plan', () => {
    expect(knownTotal(summary(), { plan: 'Guatapé', reply: 'all' })).toBe(60);
  });

  it('plan y respuesta a la vez no se saben sin traerlas todas', () => {
    expect(knownTotal(summary(), { plan: 'Guatapé', reply: 'unanswered' })).toBeNull();
  });
});

describe('shownLabel', () => {
  it('con más por cargar y el total conocido dice cuántas de cuántas', () => {
    expect(shownLabel(20, 124, true)).toBe('Mostrando 20 de 124 reseñas');
  });

  it('con todo cargado o sin total solo dice cuántas se ven', () => {
    expect(shownLabel(7, 7, false)).toBe('Mostrando 7 reseñas');
    expect(shownLabel(3, null, true)).toBe('Mostrando 3 reseñas');
  });

  it('una sola reseña va en singular', () => {
    expect(shownLabel(1, null, false)).toBe('Mostrando 1 reseña');
  });
});

describe('unansweredLabel', () => {
  it('dice cuántas reseñas faltan por responder, en singular o plural', () => {
    expect(unansweredLabel(1)).toBe('1 reseña sin responder');
    expect(unansweredLabel(4)).toBe('4 reseñas sin responder');
  });
});
