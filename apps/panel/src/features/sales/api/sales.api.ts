import { supabase } from '@/shared/api/supabase';
import { miAgencia } from '@/features/agencias/api/agencias.api';
import type { Agency } from '@/features/agencias/model/agencia';
import { misPlanes } from '@/features/planes/api/planes.api';
import type { Plan } from '@/features/planes/model/plan';
import type { SaleRow } from '../model/sales';

/**
 * Ventas de la agencia. Sin [desde]: las últimas 200 creadas (listas de Ventas y Planes). Con [desde] (yyyy-mm-dd):
 * todas las de viajes desde esa fecha, sin ese tope, para que las cifras de un período del Resumen no queden cortas en
 * una agencia con mucho movimiento. [hasta] (yyyy-mm-dd, incluido) acota los viajes por arriba.
 */
export async function agencySales(agencyId: string, from?: string, to?: string): Promise<SaleRow[]> {
  let query = supabase.from('agency_sales').select('*').eq('agency_id', agencyId);
  if (to) query = query.lte('fecha', to);
  const { data, error } = from
    ? await query.gte('fecha', from)
    : await query.order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return (data ?? []) as SaleRow[];
}

export async function mySales(options: { from?: string; to?: string } = {}): Promise<{
  agency: Agency | null;
  plans: Plan[];
  sales: SaleRow[];
}> {
  const agency = await miAgencia();
  if (!agency) return { agency: null, plans: [], sales: [] };
  const [plans, sales] = await Promise.all([
    misPlanes(agency.id),
    agencySales(agency.id, options.from, options.to),
  ]);
  return { agency, plans, sales };
}
