import type { SupabaseClient } from '@supabase/supabase-js';

import { DiversoError } from '../../errors/diverso-error';
import type { Row } from '../../models/row';
import { PublicReview, RatingDistribution } from '../../models/review';

/** Cuántas reseñas trae `resenas_publicas` si no se pide otra cantidad (su `p_limite` por defecto). */
export const DEFAULT_REVIEWS_LIMIT = 20;

export class ReviewRepository {
  private readonly client: SupabaseClient;

  constructor({ client }: { client: SupabaseClient }) {
    this.client = client;
  }

  /**
   * Reseñas publicadas del plan, más recientes primero (`resenas_publicas` con `p_plan_id`), con el
   * nombre corto del autor y la respuesta de la agencia. NO traduce errores.
   */
  async byPlan(planId: string, { limit = DEFAULT_REVIEWS_LIMIT }: { limit?: number } = {}): Promise<PublicReview[]> {
    return this.publicReviews({ p_plan_id: planId, p_limite: limit });
  }

  /**
   * Reseñas de los planes publicados de una agencia, más recientes primero, cada una con su plan
   * (`resenas_publicas` con `p_agency_id`). Con [planId], solo las de ese plan. Pagina con [limit]
   * (1 a 50) y [offset] (`p_desde`). NO traduce errores.
   */
  async byAgency(
    agencyId: string,
    { planId = null, limit = DEFAULT_REVIEWS_LIMIT, offset = 0 }: { planId?: string | null; limit?: number; offset?: number } = {},
  ): Promise<PublicReview[]> {
    return this.publicReviews({
      p_agency_id: agencyId,
      ...(planId === null ? null : { p_plan_id: planId }),
      p_limite: limit,
      p_desde: offset,
    });
  }

  /** Cuántas reseñas de cada puntaje tiene la agencia (`distribucion_resenas_agencia`). NO traduce errores. */
  async ratingDistribution(agencyId: string): Promise<RatingDistribution> {
    const { data } = await this.client.rpc('distribucion_resenas_agencia', { p_agency_id: agencyId }).throwOnError();
    return RatingDistribution.fromRows((data ?? []) as Row[]);
  }

  private async publicReviews(params: Record<string, unknown>): Promise<PublicReview[]> {
    const { data } = await this.client.rpc('resenas_publicas', params).throwOnError();
    return ((data ?? []) as Row[]).map(PublicReview.fromMap);
  }

  /**
   * Publica la reseña de una reserva propia ya viajada. El servidor valida (RLS) que la reserva
   * esté confirmada/completada, sea del usuario y la fecha ya haya pasado, y deriva plan/viajero.
   * El comentario se recorta; vacío → null. Errores → `DiversoError.fromPostgrest`.
   */
  async create({
    bookingId,
    rating,
    comment = null,
  }: {
    bookingId: string;
    rating: number;
    comment?: string | null;
  }): Promise<void> {
    const trimmed = comment?.trim() ?? null;
    try {
      await this.client
        .from('reviews')
        .insert({ booking_id: bookingId, calificacion: rating, comentario: trimmed === '' ? null : trimmed })
        .throwOnError();
    } catch (e) {
      throw DiversoError.fromPostgrest(e);
    }
  }
}
