import { supabase } from '@/shared/api/supabase';
import type { Attendee, RecentReview } from '../model/attendees';

/** Reservas vivas (pendiente de pago o confirmadas) de esas fechas, solo de los planes de la agencia. */
export async function listAttendees(planDateIds: string[]): Promise<Attendee[]> {
  if (planDateIds.length === 0) return [];
  const { data, error } = await supabase.rpc('quienes_van', { p_plan_date_ids: planDateIds });
  if (error) throw error;
  return (data ?? []) as Attendee[];
}

/** Últimas reseñas de los planes de la agencia, la más nueva primero (el servidor topa en 20). */
export async function recentReviews(limit = 3): Promise<RecentReview[]> {
  const { data, error } = await supabase.rpc('resenas_recientes_agencia', { p_limite: limit });
  if (error) throw error;
  return (data ?? []) as RecentReview[];
}
