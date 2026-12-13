/** El CSV de la lista de viajeros (para Excel o la aseguradora): una fila por viajero con su llegada, `;` como separador y BOM de UTF-8. */

import { documentText } from '@/features/plan-insights/model/buyer-details';
import type { BookingStatus } from '@/features/plan-insights/model/buyers';
import { ageAtDeparture, type Attendance, type DepartureBooking, type DepartureSeat } from './departure';

const BOM = '\uFEFF';

const HEADERS = [
  'Reserva',
  'Estado',
  'Rol',
  'Nombre',
  'Documento',
  'Fecha de nacimiento',
  'Edad a la salida',
  'Menor de edad',
  'Celular',
  'Celular de emergencia',
  'Correo',
  'Personas de la reserva',
  'Llegó',
];

const STATUS_TEXT: Record<BookingStatus, string> = {
  confirmada: 'Confirmada',
  completada: 'Completada',
  pendiente_pago: 'Pendiente de pago',
  cancelada: 'Cancelada',
};

/**
 * Una celda del CSV. Lo que empieza por `=`, `+`, `-`, `@`, tabulador o retorno lleva un apóstrofo delante: los nombres
 * los escribe el viajero y Excel ejecutaría una fórmula al abrir el archivo (inyección de CSV, OWASP). Después se
 * entrecomilla lo que tenga comillas, `;`, `,` o saltos de línea: así una hoja con la coma como separador de listas
 * (Excel en inglés) tampoco parte el texto en una celda que empiece por una fórmula.
 */
function field(raw: string): string {
  const value = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[";,\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** «Llegó» de una persona: vacío sin registrar, «Sí» si llegó y «No» si no se presentó. */
const attendanceText = (attendance: Attendance) => (attendance === null ? '' : attendance ? 'Sí' : 'No');

/** La fila de una reserva con lo que se sabe de ella y el resto en blanco: el código, el estado, el rol, el nombre y las personas. */
function bareRow(booking: DepartureBooking, role: string, name: string): string[] {
  const row = HEADERS.map(() => '');
  row[0] = booking.code;
  row[1] = STATUS_TEXT[booking.status];
  row[2] = role;
  row[3] = name;
  row[11] = String(booking.pax);
  return row;
}

/** La fila de un cupo: la persona con sus datos y su llegada, o «Sin datos» (con su llegada) si el acompañante no está registrado. */
function seatRow(booking: DepartureBooking, seat: DepartureSeat, tripDate: string): string[] {
  const role = seat.order === 0 ? 'Comprador' : 'Acompañante';
  const arrived = attendanceText(seat.attendance);
  const { traveler } = seat;
  if (!traveler) return [...bareRow(booking, role, 'Sin datos').slice(0, -1), arrived];
  const age = ageAtDeparture(traveler.birthDate, tripDate);
  return [
    booking.code,
    STATUS_TEXT[booking.status],
    role,
    traveler.fullName,
    traveler.documentNumber ? documentText(traveler.documentType, traveler.documentNumber) : '',
    traveler.birthDate ?? '',
    age ? String(age.years) : '',
    age?.minor ? 'Sí' : '',
    traveler.phone ?? '',
    traveler.emergencyPhone ?? '',
    traveler.email ?? '',
    String(booking.pax),
    arrived,
  ];
}

/**
 * La lista como texto CSV: BOM, cabecera en español y, por reserva, una fila por cupo (quien compra y luego sus
 * acompañantes); líneas con CRLF. Una reserva sin datos (sin pagar, o pagada hace más de 30 días) va con una sola fila y
 * solo el nombre corto: sus datos no se comparten y no hay llegada por persona.
 */
export function travelersCsv(bookings: DepartureBooking[], tripDate: string): string {
  const rows = bookings.flatMap((booking) =>
    booking.dataAvailable ? booking.seats.map((seat) => seatRow(booking, seat, tripDate)) : [bareRow(booking, 'Comprador', booking.buyer.fullName)],
  );
  return BOM + [HEADERS, ...rows].map((row) => row.map(field).join(';')).join('\r\n') + '\r\n';
}

/** `lista-viajeros-<plan>-<yyyy-mm-dd>.csv`, con el título del plan sin tildes ni símbolos (un título sin letras ni números se omite). */
export function csvFileName(planTitle: string, tripDate: string): string {
  const slug = planTitle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return ['lista-viajeros', slug, tripDate].filter(Boolean).join('-') + '.csv';
}
