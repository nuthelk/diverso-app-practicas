/** Lógica pura de ventas y conciliación (Resumen y Ventas). */

import { bogotaDate } from '@/features/plans/model/plan';
import { addDays, MONTHS } from '@/features/overview/model/dates';

/** Fila de la vista `agency_sales`: una reserva con su pago, comisión y saldo para la agencia. */
export interface SaleRow {
  booking_id: string;
  codigo: string;
  plan_titulo: string;
  fecha: string;
  pax: number;
  monto_total: number;
  comision: number;
  saldo_agencia: number;
  booking_estado: string;
  pago_estado: string | null;
  referencia: string | null;
  /**
   * Medio con que se pagó (enum `payment_method`: tarjeta, nequi, pse o daviplata); null si no hay pago. La vista
   * siempre lo trae; es opcional aquí para que las filas armadas a mano (pruebas) no tengan que repetirlo.
   */
  metodo?: string | null;
  /** timestamptz: cuándo se hizo la reserva (no la fecha del viaje). Siempre viene de la vista; opcional como `metodo`. */
  created_at?: string;
}

/** Los estados de Ventas: todas, las pagadas (confirmadas y completadas) o las de un estado de la reserva. */
export type SalesFilter = 'all' | 'paid' | 'cancelled' | 'pending';

/** El estado de la reserva en la base (`booking_estado`) que deja cada opción que no es «pagadas». */
const STATUS_BY_FILTER: Record<'cancelled' | 'pending', string> = {
  cancelled: 'cancelada',
  pending: 'pendiente_pago',
};

/** Ventas efectivas: reservas pagadas, ya sea por viajar (confirmada) o realizadas (completada). */
export function paidSales(sales: SaleRow[]): SaleRow[] {
  return sales.filter((v) => v.booking_estado === 'confirmada' || v.booking_estado === 'completada');
}

/** Totales de un conjunto de ventas: monto, comisión de Diverso y saldo de la agencia. */
export function salesTotals(sales: SaleRow[]): { total: number; commission: number; balance: number } {
  return {
    total: sales.reduce((s, v) => s + v.monto_total, 0),
    commission: sales.reduce((s, v) => s + v.comision, 0),
    balance: sales.reduce((s, v) => s + v.saldo_agencia, 0),
  };
}

export function filterSales(sales: SaleRow[], filter: SalesFilter): SaleRow[] {
  if (filter === 'all') return sales;
  if (filter === 'paid') return paidSales(sales);
  const status = STATUS_BY_FILTER[filter];
  return sales.filter((v) => v.booking_estado === status);
}

/** Sin plan elegido: se ven las ventas de todos los planes. */
export const ALL_PLANS = '';

/**
 * Los planes que aparecen en las ventas, una vez cada uno y en orden alfabético. La vista `agency_sales` no trae el id
 * del plan, así que los planes se identifican por su título. `keep` (el plan elegido) se incluye aunque ya no tenga
 * ventas, para que no desaparezca de la lista al cambiar las fechas.
 */
export function planTitles(sales: SaleRow[], keep: string = ALL_PLANS): string[] {
  const titles = new Set(sales.map((v) => v.plan_titulo));
  if (keep !== ALL_PLANS) titles.add(keep);
  return [...titles].sort((a, b) => a.localeCompare(b, 'es'));
}

export function filterByPlan(sales: SaleRow[], plan: string): SaleRow[] {
  if (plan === ALL_PLANS) return sales;
  return sales.filter((v) => v.plan_titulo === plan);
}

/** Fechas del viaje (yyyy-mm-dd) que acotan las ventas; vacía, ese lado queda abierto. */
export interface TripRange {
  from: string;
  to: string;
}

export const NO_RANGE: TripRange = { from: '', to: '' };

export const hasRange = (range: TripRange): boolean => Boolean(range.from || range.to);

/** Lo que está mal en el rango (para decirlo junto a «Hasta»), o null si se puede consultar. */
export function rangeIssue({ from, to }: TripRange): string | null {
  return from && to && from > to ? 'La fecha «Hasta» no puede ser anterior a «Desde».' : null;
}

/** Los extremos del rango para `mySales`: solo los que tienen fecha. */
export function tripRangeQuery({ from, to }: TripRange): { from?: string; to?: string } {
  return { ...(from ? { from } : {}), ...(to ? { to } : {}) };
}

/** Los últimos [days] días de viaje, hoy (día de Bogotá) incluido: el rango al que «Ver los últimos 30 días» ensancha. */
export function lastDays(days: number, today = new Date()): TripRange {
  const to = bogotaDate(today);
  return { from: addDays(to, -(days - 1)), to };
}

const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Día, mes (0 a 11) y año de un `yyyy-mm-dd`. */
const parts = (iso: string) => ({ day: Number(iso.slice(8, 10)), month: Number(iso.slice(5, 7)) - 1, year: iso.slice(0, 4) });

/**
 * La nota bajo las cifras: qué viajes cuentan. «Del 11 nov al 11 dic de 2026», «Del 1 al 7 dic de 2026» (el mes y el
 * año se escriben una sola vez cuando son los mismos), «Desde el …», «Hasta el …» o «Todas las fechas».
 */
export function rangeNote({ from, to }: TripRange): string {
  if (!from && !to) return 'Todas las fechas';
  const short = (iso: string) => `${parts(iso).day} ${SHORT_MONTHS[parts(iso).month]} de ${parts(iso).year}`;
  if (!to) return `Desde el ${short(from)}`;
  if (!from) return `Hasta el ${short(to)}`;
  if (from === to) return `El ${short(to)}`;
  const a = parts(from);
  const b = parts(to);
  if (a.year !== b.year) return `Del ${a.day} ${SHORT_MONTHS[a.month]} ${a.year} al ${b.day} ${SHORT_MONTHS[b.month]} ${b.year}`;
  if (a.month !== b.month) return `Del ${a.day} ${SHORT_MONTHS[a.month]} al ${short(to)}`;
  return `Del ${a.day} al ${short(to)}`;
}

/** El título de «no hay ventas en esas fechas»: «No hay ventas entre el 1 y el 7 de diciembre de 2026.» */
export function emptyRangeTitle({ from, to }: TripRange): string {
  const long = (iso: string) => `${parts(iso).day} de ${MONTHS[parts(iso).month]} de ${parts(iso).year}`;
  if (!to) return `No hay ventas desde el ${long(from)}.`;
  if (!from) return `No hay ventas hasta el ${long(to)}.`;
  if (from === to) return `No hay ventas el ${long(to)}.`;
  const a = parts(from);
  const b = parts(to);
  if (a.year !== b.year) return `No hay ventas entre el ${long(from)} y el ${long(to)}.`;
  if (a.month !== b.month) return `No hay ventas entre el ${a.day} de ${MONTHS[a.month]} y el ${long(to)}.`;
  return `No hay ventas entre el ${a.day} y el ${long(to)}.`;
}
