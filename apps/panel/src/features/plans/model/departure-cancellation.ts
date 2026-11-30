/**
 * Cancelar una salida (D-e, OK-3 a, OK-4 A): la vista previa y la respuesta de `salidas-cancelar` en el modelo del
 * panel, y los textos del diálogo, de la fila cancelada y del toast. Puro: el paso fila ↔ modelo vive en `api/`.
 */

import { cop, joinNames, plural } from '@/shared/lib/format';

/** Estado de un reembolso (valores de la tabla `refunds`). */
export type RefundStatus = 'pendiente' | 'aprobado' | 'rechazado';

/** Una reserva de la salida: nunca teléfono, correo ni documento (`nombre_corto_viajero`). */
export interface AffectedTraveler {
  code: string;
  shortName: string;
  pax: number;
  /** Estado de la reserva: `pendiente_pago` o `confirmada` antes de cancelar; `cancelada` después. */
  status: string;
  /** Lo cobrado (pago aprobado o ya reembolsado); 0 si no alcanzó a pagar. */
  amountPaid: number;
  /** El reembolso de la cancelación; null si no pagó o si la salida aún no se canceló. */
  refundStatus: RefundStatus | null;
}

/** Lo que el diálogo muestra antes de confirmar y lo que la fila cancelada necesita (`vista_previa_cancelar_salida`). */
export interface CancellationPreview {
  planDateId: string;
  /** yyyy-mm-dd */
  date: string;
  /** HH:MM, hora de Bogotá. */
  departureTime: string;
  departed: boolean;
  cancelled: boolean;
  cancelledAt: string | null;
  reason: string | null;
  travelers: AffectedTraveler[];
  /** Personas de esas reservas. */
  people: number;
  /** Lo que se devuelve: la suma de lo pagado. */
  refundTotal: number;
  /** El anticipo ya entregado a la agencia por esas reservas (se descuenta de la próxima semanal, OK-4 A). */
  advanceDelivered: number;
}

export interface RefundCounts {
  approved: number;
  pending: number;
  rejected: number;
}

/** La respuesta 200 de `salidas-cancelar`, la primera vez o en un reintento. */
export interface CancellationResult {
  planDateId: string;
  alreadyCancelled: boolean;
  /** El motivo guardado, ya recortado. */
  reason: string;
  bookings: number;
  people: number;
  refundTotal: number;
  /** Cómo quedaron los reembolsos DESPUÉS de procesarlos. */
  refunds: RefundCounts;
  refundDetails: { refundId: string; bookingCode: string; amount: number; status: RefundStatus }[];
}

/** Cuánto se ve el toast del resultado: es largo y habla de dinero, 3,2 s no alcanzan para leerlo. */
export const RESULT_TOAST_MS = 8000;

/** Límites del motivo, los mismos del servidor (`MOTIVO_INVALIDO`). */
export const REASON_MIN_LENGTH = 10;
export const REASON_MAX_LENGTH = 300;

/** Por qué el motivo no sirve todavía (recortado, de 10 a 300), o undefined si sirve. */
export function validateReason(reason: string): string | undefined {
  const length = reason.trim().length;
  if (length === 0) return 'Escribe el motivo: lo verán los viajeros.';
  if (length < REASON_MIN_LENGTH) return `El motivo debe tener al menos ${REASON_MIN_LENGTH} caracteres.`;
  if (length > REASON_MAX_LENGTH) return `El motivo puede tener hasta ${REASON_MAX_LENGTH} caracteres.`;
  return undefined;
}

/** «19/300»: cuenta lo que se guardará (recortado). */
export function reasonCounter(reason: string): string {
  return `${reason.trim().length}/${REASON_MAX_LENGTH}`;
}

/** «Se cancelan 3 reservas (7 personas) y se devuelve el 100 % de lo pagado: $ 1.380.000.» */
export function cancellationSummary(preview: CancellationPreview): string {
  const bookings = preview.travelers.length;
  if (bookings === 0) return 'Esta salida ya no tiene reservas activas: no hay nada que devolver.';
  const what =
    `Se ${plural(bookings, 'cancela', 'cancelan')} ${bookings} ${plural(bookings, 'reserva', 'reservas')} ` +
    `(${preview.people} ${plural(preview.people, 'persona', 'personas')})`;
  if (preview.refundTotal <= 0) return `${what}. Ninguna estaba pagada: no hay nada que devolver.`;
  return `${what} y se devuelve el 100 % de lo pagado: ${cop(preview.refundTotal)}.`;
}

/** El anticipo ya entregado y qué pasa con él (OK-4 A), o null si no hubo. */
export function advanceNotice(preview: CancellationPreview): string | null {
  if (preview.advanceDelivered <= 0) return null;
  return `Ya recibiste un anticipo de ${cop(preview.advanceDelivered)} por esta salida: se descontará de tu próxima liquidación semanal.`;
}

/** Cuántos reembolsos de la cancelación hay en cada estado (quien no pagó no tiene reembolso). */
export function refundCounts(travelers: Pick<AffectedTraveler, 'refundStatus'>[]): RefundCounts {
  const count = (status: RefundStatus) => travelers.filter((t) => t.refundStatus === status).length;
  return { approved: count('aprobado'), pending: count('pendiente'), rejected: count('rechazado') };
}

/** «Reembolsos de prueba: 2 aprobados · 1 pendiente», la línea de una fecha cancelada. */
export function refundStatusText(counts: RefundCounts): string {
  const parts = [
    counts.approved > 0 && `${counts.approved} ${plural(counts.approved, 'aprobado', 'aprobados')}`,
    counts.pending > 0 && `${counts.pending} ${plural(counts.pending, 'pendiente', 'pendientes')}`,
    counts.rejected > 0 && `${counts.rejected} ${plural(counts.rejected, 'rechazado', 'rechazados')}`,
  ].filter(Boolean);
  return parts.length === 0 ? 'Nadie había pagado: no hubo reembolsos.' : `Reembolsos de prueba: ${parts.join(' · ')}`;
}

/**
 * Wompi rechazó un reembolso: reintentar no lo arregla (R3), hay que devolverlo a mano. Nombra las reservas para que
 * la agencia sepa qué decirle al equipo Diverso. Null si no hay rechazados.
 */
export function rejectedRefundsNotice(travelers: Pick<AffectedTraveler, 'code' | 'refundStatus'>[]): string | null {
  const codes = travelers.filter((t) => t.refundStatus === 'rechazado').map((t) => t.code);
  if (codes.length === 0) return null;
  return codes.length === 1
    ? `Wompi rechazó el reembolso de ${codes[0]}. Reintentar no lo arregla: escríbele al equipo Diverso con ese código para que lo devuelva a mano.`
    : `Wompi rechazó los reembolsos de ${joinNames(codes)}. Reintentar no los arregla: escríbele al equipo Diverso con esos códigos para que los devuelva a mano.`;
}

/**
 * El toast al terminar: «Salida cancelada. 3 reembolsos de prueba aprobados.» / «… 1 quedó pendiente: reintenta
 * desde Fechas y cupos.». En un reintento empieza con «Reintento listo.» y da las cuentas nuevas.
 */
export function resultToast(result: Pick<CancellationResult, 'alreadyCancelled' | 'refunds'>): string {
  const { approved, pending, rejected } = result.refunds;
  const opening = result.alreadyCancelled ? 'Reintento listo.' : 'Salida cancelada.';
  if (approved + pending + rejected === 0) return `${opening} No había pagos que devolver.`;

  const sentences: string[] = [];
  // Solo la primera frase nombra «reembolso»: las siguientes ya se entienden.
  const noun = (n: number) => (sentences.length === 0 ? ` ${plural(n, 'reembolso', 'reembolsos')}` : '');
  if (approved > 0) {
    sentences.push(`${approved} ${plural(approved, 'reembolso de prueba aprobado', 'reembolsos de prueba aprobados')}.`);
  }
  if (pending > 0) {
    sentences.push(`${pending}${noun(pending)} ${plural(pending, 'quedó pendiente', 'quedaron pendientes')}: reintenta desde Fechas y cupos.`);
  }
  if (rejected > 0) {
    sentences.push(
      `${rejected}${noun(rejected)} ${plural(rejected, 'fue rechazado', 'fueron rechazados')} por Wompi: ` +
        `${plural(rejected, 'revísalo', 'revísalos')} en Fechas y cupos.`,
    );
  }
  return `${opening} ${sentences.join(' ')}`;
}
