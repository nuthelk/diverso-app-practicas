/** Lógica pura de ventas y conciliación (Resumen y Ventas). */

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

/** Los chips de Ventas: todas o las de un estado de la reserva. */
export type SalesFilter = 'all' | 'confirmed' | 'completed' | 'cancelled' | 'pending';

/** El estado de la reserva en la base (`booking_estado`) que deja cada chip. */
const STATUS_BY_FILTER: Record<Exclude<SalesFilter, 'all'>, string> = {
  confirmed: 'confirmada',
  completed: 'completada',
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
