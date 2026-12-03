import type { SupabaseClient } from '@supabase/supabase-js';

import { DiversoError } from '../../errors/diverso-error';
import type { Row } from '../../models/row';
import { Review } from '../../models/review';

export class ReviewRepository {
  private readonly client: SupabaseClient;

  constructor({ client }: { client: SupabaseClient }) {
    this.client = client;
  }

  /**
   * Reseñas del plan, más recientes primero, con el nombre del autor (`profiles(nombre)`: llega
   * null para reseñas AJENAS por RLS; se mantiene igual que en Flutter) y la respuesta de la agencia
   * (`review_replies`, una por reseña; la lee cualquier usuario con sesión). NO traduce errores.
   */
  async byPlan(planId: string, { limit = 20 }: { limit?: number } = {}): Promise<Review[]> {
    const { data } = await this.client
      .from('reviews')
      .select('*, profiles(nombre), review_replies(texto, created_at, editada_at)')
      .eq('plan_id', planId)
      .order('created_at', { ascending: false })
      .limit(limit)
      .throwOnError();
    return (data as unknown as Row[]).map(Review.fromMap);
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
