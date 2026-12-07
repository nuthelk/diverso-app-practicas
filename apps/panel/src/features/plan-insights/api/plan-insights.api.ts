import { supabase } from '@/shared/api/supabase';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { agencyPlan } from '@/features/plans/api/plans.api';
import type { Plan } from '@/features/plans/model/plan';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import type { BookingStatus, BookingTravelers, PlanBuyer, Traveler } from '../model/buyers';

/**
 * La página de un plan: sus reservas (`compradores_plan`, solo nombre corto), los datos completos de los viajeros de UNA reserva pagada
 * (`viajeros_reserva`, que se pide al pulsar «Ver datos») y su última reseña (`resenas_publicas`). Aquí, y solo aquí, se
 * traducen las columnas de la base al modelo del código.
 */

interface BuyerRow {
  booking_id: string;
  codigo: string;
  plan_date_id: string;
  fecha: string;
  nombre_corto: string;
  pax: number;
  monto_total: number;
  comision: number;
  saldo_agencia: number;
  estado: BookingStatus;
  metodo: string | null;
  created_at: string;
  datos_disponibles: boolean;
}

/** Una fila de `viajeros_reserva`: orden 0 es quien compra, 1..n los acompañantes. */
interface TravelerRow {
  orden: number;
  rol: 'comprador' | 'acompanante';
  nombre: string;
  tipo_documento: string | null;
  numero_documento: string | null;
  fecha_nacimiento: string | null;
  celular: string | null;
  celular_emergencia: string | null;
  correo: string | null;
}

const buyerFromRow = (row: BuyerRow): PlanBuyer => ({
  bookingId: row.booking_id,
  code: row.codigo,
  planDateId: row.plan_date_id,
  date: row.fecha,
  shortName: row.nombre_corto,
  pax: row.pax,
  amount: row.monto_total,
  commission: row.comision,
  agencyBalance: row.saldo_agencia,
  status: row.estado,
  method: row.metodo,
  createdAt: row.created_at,
  detailsAvailable: row.datos_disponibles,
});

const travelerFromRow = (row: TravelerRow): Traveler => ({
  fullName: row.nombre,
  documentType: row.tipo_documento,
  documentNumber: row.numero_documento,
  birthDate: row.fecha_nacimiento,
  phone: row.celular,
  emergencyPhone: row.celular_emergencia,
  email: row.correo,
});

/**
 * Todas las reservas del plan, de cualquier estado, la del viaje más reciente primero. Una persona que no es la dueña
 * recibe cero filas. La vista de ventas trae una fila por pago: si una reserva saliera repetida, se queda con la primera.
 */
export async function planBuyers(planId: string): Promise<PlanBuyer[]> {
  const { data, error } = await supabase.rpc('compradores_plan', { p_plan_id: planId });
  if (error) throw error;
  const buyers = new Map<string, PlanBuyer>();
  for (const row of (data ?? []) as BuyerRow[]) if (!buyers.has(row.booking_id)) buyers.set(row.booking_id, buyerFromRow(row));
  return [...buyers.values()];
}

/**
 * Quien compra y los acompañantes de una reserva pagada de la agencia. Cualquier otra (de otra agencia, que no existe,
 * sin pagar o cancelada) es `DATOS_NO_DISPONIBLES`, el mismo error para todas; `errorMessage` lo traduce. Los
 * acompañantes quedan por `orden`; una reserva vieja puede traer menos de los que pide su `pax`.
 */
export async function bookingTravelers(bookingId: string): Promise<BookingTravelers> {
  const { data, error } = await supabase.rpc('viajeros_reserva', { p_booking_id: bookingId });
  if (error) throw error;
  // Una función que devuelve `table` llega como lista; una fila suelta también se acepta.
  const rows = (Array.isArray(data) ? data : data ? [data] : []) as TravelerRow[];
  const buyer = rows.find((row) => row.rol === 'comprador');
  if (!buyer) throw new Error('DATOS_NO_DISPONIBLES');
  const companions = rows.filter((row) => row.rol === 'acompanante').sort((a, b) => a.orden - b.orden);
  return { buyer: travelerFromRow(buyer), companions: companions.map(travelerFromRow) };
}

/** La reseña más nueva del plan, o null si no tiene. */
export async function latestPlanReview(agencyId: string, planId: string): Promise<AgencyReview | null> {
  const { data, error } = await supabase.rpc('resenas_publicas', {
    p_agency_id: agencyId,
    p_plan_id: planId,
    p_limite: 1,
    p_desde: 0,
  });
  if (error) throw error;
  const row = ((data ?? []) as AgencyReview[])[0];
  return row ? { id: row.id, calificacion: row.calificacion, comentario: row.comentario, nombre_corto: row.nombre_corto, plan_titulo: row.plan_titulo, created_at: row.created_at } : null;
}

export interface PlanInsights {
  plan: Plan;
  buyers: PlanBuyer[];
  review: AgencyReview | null;
}

/** Todo lo de la página del plan, o null si no existe o no es de la agencia de la sesión. */
export async function planInsights(planId: string): Promise<PlanInsights | null> {
  const agency = await myAgency();
  if (!agency) return null;
  const plan = await agencyPlan(agency.id, planId);
  if (!plan) return null;
  const [buyers, review] = await Promise.all([planBuyers(planId), latestPlanReview(agency.id, planId)]);
  return { plan, buyers, review };
}
