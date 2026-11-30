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
}

export type SalesFilter = 'all' | 'paid' | 'pending';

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
  return filter === 'paid'
    ? paidSales(sales)
    : filter === 'pending'
      ? sales.filter((v) => v.booking_estado === 'pendiente_pago')
      : sales;
}
