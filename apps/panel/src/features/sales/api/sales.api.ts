import { supabase } from '@/shared/api/supabase';
import { myAgency } from '@/features/agencies/api/agencies.api';
import type { Agency } from '@/features/agencies/model/agency';
import { myPlans } from '@/features/plans/api/plans.api';
import type { Plan } from '@/features/plans/model/plan';
import type { SaleRow } from '../model/sales';

/**
 * Ventas de la agencia, la reserva más nueva primero. Sin [from]: las últimas 200 creadas (listas de Ventas y Planes).
 * Con [from] (yyyy-mm-dd): todas las de viajes desde esa fecha, sin ese tope, para que las cifras de un período del
 * Resumen o de las fechas elegidas en Ventas no queden cortas en una agencia con mucho movimiento. [to] (yyyy-mm-dd,
 * incluido) acota los viajes por arriba.
 */
export async function agencySales(agencyId: string, from?: string, to?: string): Promise<SaleRow[]> {
  let query = supabase.from('agency_sales').select('*').eq('agency_id', agencyId);
  if (to) query = query.lte('fecha', to);
  const { data, error } = from
    ? await query.gte('fecha', from).order('created_at', { ascending: false })
    : await query.order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return (data ?? []) as SaleRow[];
}

export async function mySales(options: { from?: string; to?: string } = {}): Promise<{
  agency: Agency | null;
  plans: Plan[];
  sales: SaleRow[];
}> {
  const agency = await myAgency();
  if (!agency) return { agency: null, plans: [], sales: [] };
  const [plans, sales] = await Promise.all([
    myPlans(agency.id),
    agencySales(agency.id, options.from, options.to),
  ]);
  return { agency, plans, sales };
}
