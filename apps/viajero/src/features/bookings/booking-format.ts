import {
  bogotaDay,
  bogotaTimeText,
  BookingStatus,
  SHORT_DAY_NAMES,
  LABEL_REFUND_STATUS,
  RefundStatus,
  formatCOP,
  noLineBreaks,
  SHORT_MONTH_NAMES,
  todayInBogota,
  type Booking,
  type CancellationResult,
  type CancellationPreview,
} from '@/core';
import type { StatusTone } from '@/ui/components';
import type { SegmentOption } from '@/ui/components/motion';

/**
 * Textos de «Mis reservas» y del detalle (`FinalReservas`, `FinalReservaDetalle`) y el de la política
 * de la hoja de cancelar. Las salidas se leen en hora de BOGOTÁ, no en la del teléfono (las salidas son
 * en Antioquia; `core/utils/bogota-time.ts`). La fecha del plan es una `date` de calendario: va tal cual.
 */

/** El día de la salida: el de Bogotá de la salida congelada o, si falta, la fecha del plan. */
function departureDay(b: Booking): Date | null {
  return b.departureAt !== null ? bogotaDay(b.departureAt) : (b.planDate?.date ?? null);
}

/**
 * El día de la reserva que se muestra sin hora (la caja de la foto, el resumen de la reseña): manda la
 * fecha del plan; si no está, el día de Bogotá de la salida congelada; sin ninguna, null.
 */
export function bookingDay(b: Booking): Date | null {
  return b.planDate?.date ?? (b.departureAt !== null ? bogotaDay(b.departureAt) : null);
}

/**
 * «mié 2 dic»: el día de la salida en Bogotá, sin la hora (el mensaje de ayuda por WhatsApp); null si
 * no hay ninguna salida conocida.
 */
export function departureDayText(b: Booking): string | null {
  const day = departureDay(b);
  if (day === null) return null;
  return `${SHORT_DAY_NAMES[day.getDay()]} ${day.getDate()} ${SHORT_MONTH_NAMES[day.getMonth()]}`;
}

/**
 * «mié 2 dic, 09:00» en hora de Bogotá. Sin la hora si la reserva no tiene `departureAt` (solo se
 * conoce el día de la fecha del plan); null si no hay ninguna salida conocida.
 */
export function departureText(b: Booking): string | null {
  const text = departureDayText(b);
  if (text === null) return null;
  return b.departureAt === null ? text : `${text}, ${bogotaTimeText(b.departureAt)}`;
}

/**
 * Tiempo que falta para salir: «hoy», «mañana» o «en N días» (por día de CALENDARIO de Bogotá, no por
 * bloques de 24 h), en minúscula porque sigue a la salida en la misma línea («mié 2 dic, 09:00 en 6
 * días»). Null si el viaje ya salió, no tiene salida o la reserva está cancelada.
 */
export function countdown(b: Booking, now: Date = new Date()): string | null {
  if (b.status === BookingStatus.cancelled || !b.isUpcoming(now)) return null;
  const departure = departureDay(b)!;
  const today = todayInBogota(now);
  // Como Dart: diferencia entre las fechas Y/M/D en UTC (sin saltos de horario de verano).
  const days = Math.round(
    (Date.UTC(departure.getFullYear(), departure.getMonth(), departure.getDate()) -
      Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) /
      (24 * 60 * 60 * 1000),
  );
  if (days === 0) return 'hoy';
  if (days === 1) return 'mañana';
  return `en ${days} días`;
}

export function travelersText(pax: number): string {
  return pax === 1 ? '1 persona' : `${pax} personas`;
}

/** Códigos de reserva en una frase: «DIV-A», «DIV-A y DIV-B», «DIV-A, DIV-B y DIV-C». */
export function joinCodes(codes: readonly string[]): string {
  if (codes.length <= 1) return codes[0] ?? '';
  return `${codes.slice(0, -1).join(', ')} y ${codes[codes.length - 1]}`;
}

/** Cómo se nombra el reembolso de prueba en la garantía; sin reembolso a la vista, «en proceso». */
const GUARANTEE_REFUND_STATUS: Record<RefundStatus, string> = {
  [RefundStatus.approved]: 'aprobado',
  [RefundStatus.pending]: 'pendiente',
  [RefundStatus.rejected]: 'rechazado',
  [RefundStatus.notApplicable]: 'en proceso',
};

/**
 * La garantía de una reserva cuya salida canceló la agencia (D-f): «Te devolvemos el 100 %:
 * $ 660.000 (reembolso de prueba pendiente)» con el reembolso más reciente (el de la cancelación o el
 * de un pago que llegó tarde, ambos del 100 %); pagada y sin la fila a la vista, el 100 % de lo pagado
 * «en proceso»; si no alcanzó a pagar, que no hubo cobro.
 */
function guaranteeText(b: Booking): string {
  const r = b.refund;
  if (r !== null && r.status !== RefundStatus.notApplicable) {
    return noLineBreaks(`Te devolvemos el ${r.percentage} %: ${formatCOP(r.amount)} (reembolso de prueba ${GUARANTEE_REFUND_STATUS[r.status]})`);
  }
  const paid = b.payment;
  if (paid !== null) {
    return noLineBreaks(
      `Te devolvemos el 100 %: ${formatCOP(paid.amount)} (reembolso de prueba ${GUARANTEE_REFUND_STATUS[RefundStatus.notApplicable]})`,
    );
  }
  return 'No alcanzaste a pagar: no se hizo ningún cobro.';
}

/** El aviso de una reserva cuya salida canceló la agencia (D-f), en sus tres líneas. */
export interface AgencyCancellationNotice {
  /** «La agencia canceló esta salida». */
  title: string;
  /** «Motivo: …», tal como lo escribió la agencia; null si no hay motivo guardado. */
  reason: string | null;
  /** La garantía del 100 % o «No alcanzaste a pagar: no se hizo ningún cobro.». */
  refund: string;
}

/**
 * El aviso de la tarjeta y del detalle si la agencia canceló la salida (`Booking.cancelledByAgency`);
 * null para cualquier otra reserva, también la que canceló el viajero o la que venció.
 */
export function agencyCancellationNotice(b: Booking): AgencyCancellationNotice | null {
  if (!b.cancelledByAgency) return null;
  return {
    title: 'La agencia canceló esta salida',
    reason: b.cancellationReason === null ? null : `Motivo: ${b.cancellationReason}`,
    refund: guaranteeText(b),
  };
}

/**
 * La línea de reembolso de la tarjeta y del detalle: «Reembolso de prueba aprobado, 100 %,
 * $ 330.000» (el más reciente; «%» y «$» pegados a su número) o «Sin reembolso» si se canceló una
 * reserva pagada sin devolución. Null si no aplica (nunca se pagó o no está cancelada y sin reembolso).
 * Si la agencia canceló la salida es la garantía del aviso (ver [agencyCancellationNotice]).
 */
export function refundText(b: Booking): string | null {
  if (b.cancelledByAgency) return guaranteeText(b);
  const r = b.refund;
  if (r !== null) {
    if (r.status === RefundStatus.notApplicable) return LABEL_REFUND_STATUS[RefundStatus.notApplicable];
    return noLineBreaks(`${LABEL_REFUND_STATUS[r.status]}, ${r.percentage} %, ${formatCOP(r.amount)}`);
  }
  if (b.status === BookingStatus.cancelled && b.payment !== null) return LABEL_REFUND_STATUS[RefundStatus.notApplicable];
  return null;
}

/** Color de la línea de reembolso: la marca si se devuelve (aprobado o en curso), rojo si no. */
export type RefundTone = 'positive' | 'negative';

/**
 * El color de la línea suelta de reembolso; null si no hay línea. Si la agencia canceló la salida
 * tampoco hay: la garantía va dentro del aviso, con su color.
 */
export function refundTone(b: Booking): RefundTone | null {
  if (b.cancelledByAgency || refundText(b) === null) return null;
  const status = b.refund?.status ?? RefundStatus.notApplicable;
  return status === RefundStatus.approved || status === RefundStatus.pending ? 'positive' : 'negative';
}

/** La píldora de estado de la reserva: su tono (`StatusPill`) y su texto. */
export interface BookingStatusLabel {
  tone: StatusTone;
  label: string;
}

/**
 * Estado que se muestra. Una confirmada que ya salió dice «Realizada» en el tono de «Completada»
 * (solo la etiqueta: el estado no cambia); una cancelada porque la agencia canceló la salida dice
 * «Salida cancelada» (D-f). Se calcula con el reloj [now].
 */
export function bookingStatus(b: Booking, now: Date = new Date()): BookingStatusLabel {
  switch (b.status) {
    case BookingStatus.confirmed:
      return b.departure !== null && !b.isUpcoming(now)
        ? { tone: 'completed', label: 'Realizada' }
        : { tone: 'confirmed', label: 'Confirmada' };
    case BookingStatus.pendingPayment:
      return { tone: 'pending', label: 'Pendiente' };
    case BookingStatus.cancelled:
      return { tone: 'cancelled', label: b.cancelledByAgency ? 'Salida cancelada' : 'Cancelada' };
    case BookingStatus.completed:
      return { tone: 'completed', label: 'Completada' };
  }
}

/**
 * Nombre accesible de la tarjeta de «Mis reservas». El lector lee la parte de arriba de la tarjeta
 * como UN botón y su nombre tapa los textos de adentro, así que resume la tarjeta: «Fin de semana en
 * Guatapé — 2 días, Café y Montaña Tours, reserva DIV-FUT02, confirmada, salida mié 2 dic, 09:00 en
 * 5 días, 2 personas, total $ 660.000». La salida y la cuenta regresiva son las de la tarjeta (en hora
 * de Bogotá); si la tarjeta muestra la línea de reembolso, también va. Si la agencia canceló la salida
 * va su aviso en lugar de esa línea: «La agencia canceló esta salida, Motivo: …, Te devolvemos…» (T5).
 * Las personas y el total están en el pie (fuera del botón), pero se repiten para que el botón diga de
 * qué reserva se trata entera.
 */
export function bookingAccessibilityLabel(b: Booking, now: Date = new Date()): string {
  const departure = departureText(b);
  const remaining = countdown(b, now);
  const notice = agencyCancellationNotice(b);
  // Dentro de la lista separada por comas, un punto final cortaría la lectura a destiempo.
  const noticeParts = notice === null ? [] : [notice.title, notice.reason ?? '', notice.refund].map(withoutFinalPeriod);
  return [
    b.plan?.title ?? 'Plan',
    b.plan?.agency?.name ?? '',
    `reserva ${b.code}`,
    bookingStatus(b, now).label.toLowerCase(),
    departure === null ? '' : `salida ${departure}${remaining === null ? '' : ` ${remaining}`}`,
    ...(notice === null ? [refundText(b) ?? ''] : noticeParts),
    travelersText(b.pax),
    `total ${formatCOP(b.totalAmount)}`,
  ]
    .filter((part) => part !== '')
    .join(', ');
}

/** «No se hizo ningún cobro.» → «No se hizo ningún cobro» (unos puntos suspensivos «...» se quedan). */
function withoutFinalPeriod(text: string): string {
  return text.endsWith('.') && !text.endsWith('..') ? text.slice(0, -1) : text;
}

/**
 * La caja día/MES de la foto de la tarjeta («2» / «DIC»), con el mes corto en mayúscula como la caja
 * de «Elige la fecha» («SEPT» en septiembre, para coincidir con «vie 25 sept»). El día es
 * [bookingDay]: la fecha del plan o el de Bogotá de la salida congelada; sin ninguna, null.
 */
export function dateBox(b: Booking): { day: string; month: string } | null {
  const date = bookingDay(b);
  if (date === null) return null;
  return { day: String(date.getDate()), month: SHORT_MONTH_NAMES[date.getMonth()].toUpperCase() };
}

/** Las dos pestañas de «Mis reservas». */
export type BookingTab = 'upcoming' | 'history';

/** «Próximas (2)» / «Historial (16)»: las opciones del segmentado con sus contadores. */
export function bookingTabOptions(upcomingCount: number, historyCount: number): SegmentOption<BookingTab>[] {
  return [
    { value: 'upcoming', label: `Próximas (${upcomingCount})` },
    { value: 'history', label: `Historial (${historyCount})` },
  ];
}

/**
 * Aviso tras cancelar: «Reserva cancelada y cupos liberados. Reembolso de prueba aprobado:
 * $ 190.000 (100 %).» (sin monto si no hay reembolso).
 */
export function cancellationMessage(r: CancellationResult): string {
  const label = LABEL_REFUND_STATUS[r.status];
  const refund =
    r.status === RefundStatus.notApplicable ? label : `${label}: ${formatCOP(r.amount)} (${r.percentage} %)`;
  return `Reserva cancelada y cupos liberados. ${refund}.`;
}

/** Si cancelar AHORA devuelve algo: la hoja lo dice en menta; si no, en rojo. */
export function previewRefunds(v: CancellationPreview): boolean {
  return v.applies && v.percentage > 0;
}

/** Lo que la política del plan da si se cancela AHORA (viene de `vista_previa_cancelacion`). */
export function cancellationPolicyText(v: CancellationPreview): string {
  if (!previewRefunds(v)) return `Si cancelas ahora no recibirás reembolso. ${v.reason}`;
  const howMuch = `${v.percentage} % (${formatCOP(v.amount)})`;
  const policy = v.percentage >= 100 ? '' : ' según la política del plan';
  return `Si cancelas ahora te devolvemos el ${howMuch}${policy}. Es un reembolso de prueba: no se mueve dinero real.`;
}
