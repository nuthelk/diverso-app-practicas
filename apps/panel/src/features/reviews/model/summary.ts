/**
 * La calificación general de la agencia y lo que falta por responder: se arma con lecturas que ya existen (la
 * distribución del servidor, el promedio y el conteo de cada plan y las respuestas publicadas), sin traer todas las
 * reseñas. Las traduce a este modelo `api/summary.api.ts`.
 */

import { plural } from '@/shared/lib/format';
import type { ReviewWithReply } from './replies';

/** Cuántas reseñas tienen esas estrellas. */
export interface StarCount {
  stars: number;
  count: number;
}

/** El promedio de un plan con reseñas. */
export interface PlanRating {
  title: string;
  average: number;
  count: number;
}

export interface ReviewsSummary {
  /** Reseñas de los planes visibles en el catálogo: las de la calificación general. */
  total: number;
  /** null: no hay reseñas. */
  average: number | null;
  /** De 5 a 1 estrellas. */
  distribution: StarCount[];
  /** Los planes con reseñas. */
  plans: PlanRating[];
  /** Todas las reseñas de los planes de la agencia (también las de los planes que hoy no se publican). */
  reviews: number;
  unanswered: number;
}

/** El total y el promedio ponderado de una distribución por estrellas. */
export function overallRating(distribution: StarCount[]): { total: number; average: number | null } {
  const total = distribution.reduce((sum, row) => sum + row.count, 0);
  const points = distribution.reduce((sum, row) => sum + row.stars * row.count, 0);
  return { total, average: total > 0 ? points / total : null };
}

/** Las reseñas que aún no tienen respuesta: todas las de los planes menos las respuestas publicadas. */
export function unansweredCount(plans: PlanRating[], replies: number): number {
  return Math.max(plans.reduce((sum, plan) => sum + plan.count, 0) - replies, 0);
}

export type ReplyFilter = 'all' | 'unanswered' | 'answered';

export interface ReviewFilters {
  /** El título del plan, o null para todos. */
  plan: string | null;
  reply: ReplyFilter;
}

/** Los números de «Todas / Sin responder / Respondidas». */
export function replyCounts(summary: ReviewsSummary): Record<ReplyFilter, number> {
  return {
    all: summary.reviews,
    unanswered: summary.unanswered,
    answered: Math.max(summary.reviews - summary.unanswered, 0),
  };
}

/** Las reseñas ya cargadas que cumplen los filtros. */
export function filterReviews(reviews: ReviewWithReply[], filters: ReviewFilters): ReviewWithReply[] {
  return reviews.filter(
    (r) =>
      (filters.plan === null || r.plan_titulo === filters.plan) &&
      (filters.reply === 'all' || (filters.reply === 'answered') === (r.reply !== null)),
  );
}

/**
 * Cuántas reseñas cumplen los filtros en total (no solo las cargadas), o null si no se sabe: el servidor cuenta por plan
 * y por respuesta, no las dos cosas juntas.
 */
export function knownTotal(summary: ReviewsSummary, filters: ReviewFilters): number | null {
  const counts = replyCounts(summary);
  if (filters.plan === null) return counts[filters.reply];
  if (filters.reply !== 'all') return null;
  return summary.plans.find((plan) => plan.title === filters.plan)?.count ?? null;
}

/** «Mostrando 20 de 124 reseñas»; sin más por cargar, o sin saber el total, solo cuántas se ven. */
export function shownLabel(shown: number, total: number | null, hasMore: boolean): string {
  const noun = plural(shown, 'reseña', 'reseñas');
  return hasMore && total !== null && total >= shown ? `Mostrando ${shown} de ${total} ${noun}` : `Mostrando ${shown} ${noun}`;
}

/** Cómo se lee el contador del menú junto a «Reseñas»: «2 reseñas sin responder». */
export function unansweredLabel(count: number): string {
  return `${count} ${plural(count, 'reseña', 'reseñas')} sin responder`;
}
