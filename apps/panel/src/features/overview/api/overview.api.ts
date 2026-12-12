import { supabase } from '@/shared/api/supabase';
import { agencySales } from '@/features/sales/api/sales.api';
import type { SaleRow } from '@/features/sales/model/sales';
import type { Attendee, RecentReview } from '../model/attendees';
import { previousPeriod, type Period } from '../model/period';

/** Reservas vivas (pendiente de pago o confirmadas) de esas fechas, solo de los planes de la agencia. */
export async function listAttendees(planDateIds: string[]): Promise<Attendee[]> {
  if (planDateIds.length === 0) return [];
  const { data, error } = await supabase.rpc('quienes_van', { p_plan_date_ids: planDateIds });
  if (error) throw error;
  return (data ?? []) as Attendee[];
}

/**
 * Ventas de los viajes del período anterior, de igual largo y pegado al elegido: con ellas se dice cuánto subieron o bajaron
 * las cifras de plata. Es la misma lectura de `agency_sales` de las ventas del período (sin tabla ni función nuevas).
 */
export function salesBefore(agencyId: string, period: Pick<Period, 'from' | 'to'>): Promise<SaleRow[]> {
  const before = previousPeriod(period);
  return agencySales(agencyId, before.from, before.to);
}

/** Últimas reseñas de los planes de la agencia, la más nueva primero (el servidor topa en 20). */
export async function recentReviews(limit = 3): Promise<RecentReview[]> {
  const { data, error } = await supabase.rpc('resenas_recientes_agencia', { p_limite: limit });
  if (error) throw error;
  return (data ?? []) as RecentReview[];
}
