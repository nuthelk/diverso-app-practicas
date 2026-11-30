/**
 * «Quiénes van» y reseñas recientes: lo que el servidor le deja ver a la agencia de sus viajeros
 * (funciones `quienes_van` y `resenas_recientes_agencia`, migración 0015). Solo nombre corto y número de
 * personas: nunca teléfono, correo ni documento.
 */

import { plural } from '@/shared/lib/format';

export type LiveBookingStatus = 'pendiente_pago' | 'confirmada';

export interface Attendee {
  plan_date_id: string;
  booking_id: string;
  codigo: string;
  /** «Laura V.»: primera palabra + inicial del último apellido; «Viajero» si no hay nombre. */
  nombre_corto: string;
  pax: number;
  estado: LiveBookingStatus;
}

export interface RecentReview {
  calificacion: number;
  comentario: string | null;
  nombre_corto: string;
  plan_titulo: string;
  created_at: string;
}

/** Qué hay en «Quiénes van»: cargando, las reservas o el error (con reintento). */
export type AttendeesStatus = 'loading' | 'ok' | 'error';

/** Una reserva de «Quiénes van», lista para pintar. */
export interface DepartureBooking {
  id: string;
  /** «Laura V.». */
  name: string;
  pax: number;
  /** «2 personas». */
  text: string;
  /** Aún no la pagan: la salida cuenta con ella, pero no está confirmada. */
  pending: boolean;
}

/** Las reservas vivas agrupadas por fecha del plan; en cada una, las confirmadas primero (el resto conserva su orden). */
export function bookingsByDate(rows: Attendee[]): Map<string, DepartureBooking[]> {
  const groups = new Map<string, DepartureBooking[]>();
  for (const f of rows) {
    const list = groups.get(f.plan_date_id) ?? [];
    list.push({
      id: f.booking_id,
      name: f.nombre_corto,
      pax: f.pax,
      text: `${f.pax} ${plural(f.pax, 'persona', 'personas')}`,
      pending: f.estado === 'pendiente_pago',
    });
    groups.set(f.plan_date_id, list);
  }
  for (const [id, list] of groups) {
    groups.set(id, [...list.filter((r) => !r.pending), ...list.filter((r) => r.pending)]);
  }
  return groups;
}

/** «5 de 24 cupos reservados · 19 libres». */
export function spotsText(s: { booked: number; total: number; free: number }): string {
  return `${s.booked} de ${s.total} cupos reservados · ${s.free} ${plural(s.free, 'libre', 'libres')}`;
}
