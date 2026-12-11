/**
 * Cancelaciones del período: cuántas reservas PAGADAS se cancelaron, por qué y cuánto se devolvió.
 *
 * Por qué se canceló: `bookings.cancelacion_origen` (0021) admite 'viajero', 'vencimiento' y 'salida_cancelada', pero
 * hoy la base solo escribe 'salida_cancelada' (cancelar_salida); null es una reserva anterior a 0021, cancelada por el
 * viajero o vencida. Por eso el origen se completa con el pago:
 *   - nunca se cobró (sin pago aprobado, o el cobro llegó tarde o por otro monto y se devolvió entero: reembolsos
 *     'pago_tardio' / 'monto_no_coincide') → «sin pagar»: venció o se canceló antes de pagar. No es una venta
 *     cancelada: va aparte y no cuenta en la tasa;
 *   - se cobró y la salida se canceló → «salida cancelada»;
 *   - se cobró y no → «viajero» (cancelar_reserva, o el viajero eliminó su cuenta).
 *
 * Tasa de cancelación = canceladas después de pagar / (pagadas vigentes + canceladas después de pagar).
 * Reembolsos = los de origen 'cancelacion' de esas canceladas: el total suma los aprobados y los pendientes (lo que
 * vuelve al viajero); los rechazados solo se cuentan.
 */

import { paidSales, type SaleRow } from '@/features/sales/model/sales';
import { uniqueBookings, wasCharged } from './sales-figures';

/** Valores de `bookings.cancelacion_origen` (contrato con Supabase). */
export type CancellationOrigin = 'viajero' | 'vencimiento' | 'salida_cancelada';

export interface BookingCancellation {
  bookingId: string;
  origin: CancellationOrigin | null;
}

/** Valores de `refunds.estado` y `refunds.origen` (contrato con Supabase). */
export type RefundStatus = 'pendiente' | 'aprobado' | 'rechazado';
export type RefundOrigin = 'cancelacion' | 'pago_tardio' | 'monto_no_coincide';

export interface Refund {
  id: string;
  bookingId: string;
  amount: number;
  percent: number;
  status: RefundStatus;
  origin: RefundOrigin;
  simulated: boolean;
  createdAt: string;
}

export type CancellationCause = 'traveler' | 'departure' | 'unpaid';

/** Reembolsos que devuelven un cobro que no fue una venta (pago tardío o de otro monto). */
const NOT_A_SALE: RefundOrigin[] = ['pago_tardio', 'monto_no_coincide'];

/** Por qué se canceló una reserva cancelada (ver arriba). */
export function cancellationCause(row: SaleRow, origin: CancellationOrigin | null, refunds: Refund[]): CancellationCause {
  const refundedAsNotASale = refunds.some((r) => r.bookingId === row.booking_id && NOT_A_SALE.includes(r.origin));
  if (!wasCharged(row) || refundedAsNotASale || origin === 'vencimiento') return 'unpaid';
  return origin === 'salida_cancelada' ? 'departure' : 'traveler';
}

export interface CancellationSummary {
  /** Reservas pagadas del período, también las que después se cancelaron (el denominador de la tasa). */
  paid: number;
  /** Las que se cancelaron después de pagar. */
  cancelled: number;
  /** null: no hubo reservas pagadas. */
  rate: number | null;
  traveler: number;
  departure: number;
  /** Canceladas sin haberse pagado nunca: aparte, no cuentan en la tasa. */
  unpaid: number;
  /** Las canceladas después de pagar, por plan: de más a menos y, a igual cantidad, por nombre. */
  byPlan: { title: string; count: number }[];
  refunds: { total: number; approved: number; pending: number; rejected: number };
}

export function cancellationSummary(rows: SaleRow[], cancellations: BookingCancellation[], refunds: Refund[]): CancellationSummary {
  const bookings = uniqueBookings(rows);
  const originOf = new Map(cancellations.map((c) => [c.bookingId, c.origin]));
  const causes = bookings
    .filter((r) => r.booking_estado === 'cancelada')
    .map((r) => ({ id: r.booking_id, cause: cancellationCause(r, originOf.get(r.booking_id) ?? null, refunds) }));
  const counted = new Set(causes.filter((c) => c.cause !== 'unpaid').map((c) => c.id));
  const planOf = new Map(bookings.map((r) => [r.booking_id, r.plan_titulo]));
  const cancelledByPlan = new Map<string, number>();
  for (const id of counted) cancelledByPlan.set(planOf.get(id)!, (cancelledByPlan.get(planOf.get(id)!) ?? 0) + 1);
  const own = refunds.filter((r) => r.origin === 'cancelacion' && counted.has(r.bookingId));
  const paid = paidSales(bookings).length + counted.size;
  return {
    paid,
    cancelled: counted.size,
    rate: paid > 0 ? counted.size / paid : null,
    traveler: causes.filter((c) => c.cause === 'traveler').length,
    departure: causes.filter((c) => c.cause === 'departure').length,
    unpaid: causes.filter((c) => c.cause === 'unpaid').length,
    byPlan: [...cancelledByPlan.entries()]
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, 'es')),
    refunds: {
      total: own.filter((r) => r.status !== 'rechazado').reduce((s, r) => s + r.amount, 0),
      approved: own.filter((r) => r.status === 'aprobado').length,
      pending: own.filter((r) => r.status === 'pendiente').length,
      rejected: own.filter((r) => r.status === 'rechazado').length,
    },
  };
}
