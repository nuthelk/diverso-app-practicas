import { supabase } from '@/shared/api/supabase';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { planBuyers } from '@/features/plan-insights/api/plan-insights.api';
import type { BookingStatus, Traveler } from '@/features/plan-insights/model/buyers';
import type { Plan, PlanDate } from '@/features/plans/model/plan';
import { collectedOn, type Attendance, type DepartureBooking, type DepartureSheet } from '../model/departure';

/**
 * La página de una salida: su plan y su fecha (consulta a `plans`), y las reservas con sus viajeros
 * (`lista_viajeros_salida`) y el check-in de cada persona (`registrar_asistencia_persona` y `registrar_asistencia`,
 * migraciones 0031 y 0033). Aquí, y solo aquí, se traducen las columnas de la base al modelo del código.
 */

/**
 * Una fila de `lista_viajeros_salida`: un cupo de una reserva; orden 0 es quien compra, 1..pax−1 los acompañantes. `llegaron`
 * es el total de la reserva; `llego` y `llego_at`, lo de esa persona. `registrado` false: un cupo pagado sin acompañante
 * registrado, sin nombre ni datos.
 */
interface TravelerRow {
  booking_id: string;
  codigo: string;
  estado: BookingStatus;
  pax: number;
  llegaron: number | null;
  checkin_at: string | null;
  datos_disponibles: boolean;
  orden: number;
  rol: 'comprador' | 'acompanante';
  /** null solo en un cupo sin acompañante registrado. */
  nombre: string | null;
  tipo_documento: string | null;
  numero_documento: string | null;
  fecha_nacimiento: string | null;
  celular: string | null;
  celular_emergencia: string | null;
  correo: string | null;
  llego: Attendance;
  llego_at: string | null;
  registrado: boolean;
}

const travelerFromRow = (row: TravelerRow): Traveler => ({
  fullName: row.nombre ?? '',
  documentType: row.tipo_documento,
  documentNumber: row.numero_documento,
  birthDate: row.fecha_nacimiento,
  phone: row.celular,
  emergencyPhone: row.celular_emergencia,
  email: row.correo,
});

/**
 * Los viajeros de la salida, una reserva por elemento y en el orden en que llegan (la base las entrega por fecha de
 * reserva), cada una con un cupo por persona. Una reserva sin datos (sin pagar, o pagada hace más de 30 días) trae solo el
 * nombre corto y ningún cupo. Fecha ajena o inexistente: `DATOS_NO_DISPONIBLES`, que `errorMessage` traduce.
 */
export async function departureTravelers(planDateId: string): Promise<DepartureBooking[]> {
  const { data, error } = await supabase.rpc('lista_viajeros_salida', { p_plan_date_id: planDateId });
  if (error) throw error;
  // Una función que devuelve `table` llega como lista; una fila suelta también se acepta.
  const rows = (Array.isArray(data) ? data : data ? [data] : []) as TravelerRow[];
  const byBooking = new Map<string, TravelerRow[]>();
  for (const row of rows) byBooking.set(row.booking_id, [...(byBooking.get(row.booking_id) ?? []), row]);

  const bookings: DepartureBooking[] = [];
  for (const group of byBooking.values()) {
    const buyer = group.find((row) => row.rol === 'comprador');
    if (!buyer) continue;
    bookings.push({
      bookingId: buyer.booking_id,
      code: buyer.codigo,
      status: buyer.estado,
      pax: buyer.pax,
      arrived: buyer.llegaron,
      dataAvailable: buyer.datos_disponibles,
      buyer: travelerFromRow(buyer),
      seats: buyer.datos_disponibles
        ? [...group]
            .sort((a, b) => a.orden - b.orden)
            .map((row) => ({ order: row.orden, traveler: row.registrado ? travelerFromRow(row) : null, attendance: row.llego, attendanceAt: row.llego_at }))
        : [],
    });
  }
  return bookings;
}

/**
 * Guarda la llegada de una persona de la reserva (`order` es su cupo): true llegó, false no se presentó, o null para volver
 * a «sin registrar». La base valida la reserva, que sea pagada, el cupo y la ventana de fechas, y recalcula el total de la
 * reserva; sus códigos de error los traduce `errorMessage`.
 */
export async function recordAttendance(bookingId: string, order: number, attendance: Attendance): Promise<void> {
  const { error } = await supabase.rpc('registrar_asistencia_persona', { p_booking_id: bookingId, p_orden: order, p_llego: attendance });
  if (error) throw error;
}

/**
 * «Marcar todos»: anota como llegadas a las `pax` personas de la reserva en una sola llamada. `registrar_asistencia` marca
 * cada cupo (quien ya estaba como llegado conserva su hora), con las mismas validaciones.
 */
export async function recordAllArrived(bookingId: string, pax: number): Promise<void> {
  const { error } = await supabase.rpc('registrar_asistencia', { p_booking_id: bookingId, p_llegaron: pax });
  if (error) throw error;
}

/**
 * La fecha dentro de un plan de la agencia de la sesión (con la agencia, para la hoja impresa), o null si no existe, es
 * de otra agencia o el id no es un uuid. El plan publicado de otra agencia también lo lee RLS: por eso se filtra por
 * `agency_id`. `plan_dates!inner` deja en el plan solo la fecha pedida.
 */
async function departureOfAgency(planDateId: string): Promise<{ plan: Plan; date: PlanDate } | null> {
  const agency = await myAgency();
  if (!agency) return null;
  const { data, error } = await supabase
    .from('plans')
    .select('*, agencies(*), plan_dates!inner(*)')
    .eq('agency_id', agency.id)
    .eq('plan_dates.id', planDateId)
    .maybeSingle();
  if (error) {
    if ((error as { code?: string }).code === '22P02') return null;
    throw error;
  }
  const plan = data as Plan | null;
  const date = plan?.plan_dates[0];
  return plan && date ? { plan, date } : null;
}

/**
 * Todo lo de la página de la salida, o null si no existe o no es de la agencia de la sesión (y entonces no se piden los
 * viajeros ni las reservas). Lo recaudado sale de las reservas del plan (`compradores_plan`, que trae el monto de cada una):
 * si esa lectura falla, la salida se ve igual y solo falta esa cifra, porque el día del viaje lo importante es la lista.
 */
export async function departureSheet(planDateId: string): Promise<DepartureSheet | null> {
  const found = await departureOfAgency(planDateId);
  if (!found) return null;
  const [bookings, collected] = await Promise.all([
    departureTravelers(planDateId),
    planBuyers(found.plan.id).then(
      (buyers) => collectedOn(buyers, planDateId),
      () => undefined,
    ),
  ]);
  return { ...found, bookings, collected };
}
