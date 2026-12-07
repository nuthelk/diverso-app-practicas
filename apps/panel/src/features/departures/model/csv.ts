/** El CSV de la lista de viajeros (para Excel o la aseguradora): una fila por viajero, `;` como separador y BOM de UTF-8. */

import { documentText } from '@/features/plan-insights/model/buyer-details';
import type { BookingStatus, Traveler } from '@/features/plan-insights/model/buyers';
import { ageAtDeparture, type DepartureBooking } from './departure';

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
  'Llegaron',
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

function travelerRow(booking: DepartureBooking, traveler: Traveler, role: string, tripDate: string): string[] {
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
    booking.arrived === null ? '' : String(booking.arrived),
  ];
}

/** Una reserva sin pagar va con una sola fila y solo el nombre corto: sus datos no se comparten hasta que pague. */
function pendingRow(booking: DepartureBooking): string[] {
  const row = HEADERS.map(() => '');
  row[0] = booking.code;
  row[1] = STATUS_TEXT[booking.status];
  row[2] = 'Comprador';
  row[3] = booking.buyer.fullName;
  row[11] = String(booking.pax);
  return row;
}

/** La lista como texto CSV: BOM, cabecera en español y, por reserva, quien compra y luego sus acompañantes; líneas con CRLF. */
export function travelersCsv(bookings: DepartureBooking[], tripDate: string): string {
  const rows = bookings.flatMap((booking) =>
    booking.dataAvailable
      ? [
          travelerRow(booking, booking.buyer, 'Comprador', tripDate),
          ...booking.companions.map((companion) => travelerRow(booking, companion, 'Acompañante', tripDate)),
        ]
      : [pendingRow(booking)],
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
