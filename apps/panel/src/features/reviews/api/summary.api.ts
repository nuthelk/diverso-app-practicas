import { supabase } from '@/shared/api/supabase';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { overallRating, unansweredCount, type PlanRating, type ReviewsSummary, type StarCount } from '../model/summary';

/**
 * Lo que la página de reseñas y el riel necesitan saber de TODAS las reseñas sin traerlas: son lecturas que la agencia
 * ya tenía (`plans`, `review_replies` y `distribucion_resenas_agencia`), no hizo falta ninguna migración. Aquí, y solo
 * aquí, se traducen las columnas de la base a los nombres del modelo.
 */

interface PlanRow {
  titulo: string;
  rating_promedio: number;
  reviews_count: number;
}

interface DistributionRow {
  calificacion: number;
  total: number;
}

/**
 * Los planes de la agencia con reseñas (su promedio y cuántas tienen: lo mantiene la base al escribir una reseña) y
 * cuántas respuestas ha publicado la agencia.
 */
export async function agencyReviewCounts(agencyId: string): Promise<{ plans: PlanRating[]; replies: number }> {
  const [plans, replies] = await Promise.all([
    supabase
      .from('plans')
      .select('titulo, rating_promedio, reviews_count')
      .eq('agency_id', agencyId)
      .gt('reviews_count', 0)
      .order('titulo'),
    supabase.from('review_replies').select('review_id', { count: 'exact', head: true }).eq('agency_id', agencyId),
  ]);
  if (plans.error) throw plans.error;
  if (replies.error) throw replies.error;
  return {
    plans: ((plans.data ?? []) as PlanRow[]).map((row) => ({
      title: row.titulo,
      average: Number(row.rating_promedio),
      count: row.reviews_count,
    })),
    replies: replies.count ?? 0,
  };
}

/** La calificación general (distribución por estrellas, total y promedio), el promedio por plan y lo que falta responder. */
export async function reviewsSummary(agencyId: string): Promise<ReviewsSummary> {
  const [distribution, counts] = await Promise.all([
    supabase.rpc('distribucion_resenas_agencia', { p_agency_id: agencyId }),
    agencyReviewCounts(agencyId),
  ]);
  if (distribution.error) throw distribution.error;
  const stars: StarCount[] = ((distribution.data ?? []) as DistributionRow[]).map((row) => ({
    stars: row.calificacion,
    count: row.total,
  }));
  return {
    ...overallRating(stars),
    distribution: stars,
    plans: counts.plans,
    reviews: counts.plans.reduce((sum, plan) => sum + plan.count, 0),
    unanswered: unansweredCount(counts.plans, counts.replies),
  };
}

/** El resumen de la agencia de la cuenta; null si la cuenta aún no tiene agencia. */
export async function myReviewsSummary(): Promise<ReviewsSummary | null> {
  const agency = await myAgency();
  return agency ? reviewsSummary(agency.id) : null;
}
