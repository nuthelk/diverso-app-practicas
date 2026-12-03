/**
 * Calificaciones de los viajeros (1 a 5) de las reseñas de la agencia (`resenas_agencia`, 0018). Esa función no filtra
 * por fecha ni trae el día del viaje: el período de las reseñas es el día en que se ESCRIBIERON (`created_at`, en
 * Bogotá), no el del viaje como en las ventas.
 */

import { bogotaDate } from '@/features/plans/model/plan';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import { inRange, type DateRange } from './period';

export interface RatingSummary {
  count: number;
  /** null: no hubo reseñas. */
  average: number | null;
  /** De 5 a 1 estrellas. */
  histogram: { stars: number; count: number }[];
  /** El plan con mejor promedio, si hay al menos dos planes reseñados (con uno solo no hay con qué compararlo). */
  best: { title: string; average: number; count: number } | null;
}

export function reviewsIn(reviews: AgencyReview[], range: DateRange): AgencyReview[] {
  return reviews.filter((r) => inRange(bogotaDate(new Date(r.created_at)), range));
}

const average = (list: AgencyReview[]) => list.reduce((s, r) => s + r.calificacion, 0) / list.length;

export function ratingSummary(reviews: AgencyReview[]): RatingSummary {
  const byPlan = new Map<string, AgencyReview[]>();
  for (const r of reviews) byPlan.set(r.plan_titulo, [...(byPlan.get(r.plan_titulo) ?? []), r]);
  const plans = [...byPlan.entries()]
    .map(([title, list]) => ({ title, average: average(list), count: list.length }))
    .sort((a, b) => b.average - a.average || b.count - a.count || a.title.localeCompare(b.title, 'es'));
  return {
    count: reviews.length,
    average: reviews.length ? average(reviews) : null,
    histogram: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: reviews.filter((r) => r.calificacion === stars).length })),
    best: plans.length >= 2 ? plans[0] : null,
  };
}
