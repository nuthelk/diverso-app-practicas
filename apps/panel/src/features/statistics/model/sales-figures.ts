/**
 * Las cifras de ventas de un período, de las filas de `agency_sales` cuyos VIAJES caen en él (como el Resumen).
 *
 *   Reservas          = reservas pagadas: confirmadas (por viajar) y completadas (ya viajaron).
 *   Viajeros          = Σ pax de esas reservas.
 *   Ingresos netos    = Σ saldo_agencia de esas reservas: lo que le queda a la agencia tras la comisión de Diverso.
 *   Ticket promedio   = Σ monto_total / reservas: lo que paga una reserva en total (null sin reservas).
 *   Anticipación media = promedio de los días entre el día de la reserva (Bogotá) y el del viaje (null sin dato).
 */

import { bogotaDate } from '@/features/plans/model/plan';
import { paidSales, salesTotals, type SaleRow } from '@/features/sales/model/sales';
import { daysIn } from './period';

/** Hubo cobro: el pago se aprobó (o se aprobó y después se devolvió). */
export const wasCharged = (row: Pick<SaleRow, 'pago_estado'>) => row.pago_estado === 'aprobado' || row.pago_estado === 'reembolsado';

/**
 * Una fila por reserva. La vista une cada reserva con sus pagos (`left join payments`): si una tuviera dos, saldría
 * dos veces; se queda la del pago cobrado (o la primera).
 */
export function uniqueBookings(rows: SaleRow[]): SaleRow[] {
  const byId = new Map<string, SaleRow>();
  for (const row of rows) {
    const kept = byId.get(row.booking_id);
    if (!kept || (!wasCharged(kept) && wasCharged(row))) byId.set(row.booking_id, row);
  }
  return [...byId.values()];
}

/** Días entre el día de la reserva (calendario de Bogotá) y el del viaje; 0 si se reservó el mismo día. */
export function leadDays(row: Pick<SaleRow, 'created_at' | 'fecha'>): number | null {
  if (!row.created_at) return null;
  const booked = bogotaDate(new Date(row.created_at));
  return Math.max(0, daysIn({ from: booked, to: row.fecha }) - 1);
}

export interface SalesFigures {
  gross: number;
  commission: number;
  net: number;
  bookings: number;
  travelers: number;
  averageTicket: number | null;
  travelersPerBooking: number | null;
  leadDays: number | null;
}

const mean = (values: number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null);

export function salesFigures(rows: SaleRow[]): SalesFigures {
  const paid = paidSales(uniqueBookings(rows));
  const { total, commission, balance } = salesTotals(paid);
  const travelers = paid.reduce((s, r) => s + r.pax, 0);
  const leads = paid.map(leadDays).filter((d): d is number => d !== null);
  return {
    gross: total,
    commission,
    net: balance,
    bookings: paid.length,
    travelers,
    averageTicket: paid.length ? total / paid.length : null,
    travelersPerBooking: paid.length ? travelers / paid.length : null,
    leadDays: mean(leads),
  };
}
