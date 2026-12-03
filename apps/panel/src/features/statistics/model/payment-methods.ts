/**
 * Métodos de pago de las reservas pagadas del período (columna `metodo` de `agency_sales`, enum `payment_method`).
 * La parte de cada método es sobre las reservas pagadas; una reserva pagada sin método conocido va como «Sin dato».
 */

import { paidSales, type SaleRow } from '@/features/sales/model/sales';
import { uniqueBookings } from './sales-figures';

/** Los valores del enum `payment_method` (contrato con Supabase) y cómo se muestran. */
const METHOD_LABELS: Record<string, string> = {
  tarjeta: 'Tarjeta',
  nequi: 'Nequi',
  pse: 'PSE',
  daviplata: 'Daviplata',
};

/** Las billeteras del celular. */
const WALLETS = ['nequi', 'daviplata'];

export interface MethodShare {
  /** Valor del enum; null si la reserva no tiene método. */
  method: string | null;
  label: string;
  count: number;
  /** Parte de las reservas pagadas (0 a 1). */
  share: number;
}

/** Orden a igual cantidad: el del enum, después los desconocidos y al final «Sin dato». */
const rank = (method: string | null) => (method === null ? 99 : method in METHOD_LABELS ? Object.keys(METHOD_LABELS).indexOf(method) : 50);

export function paymentMethodShares(rows: SaleRow[]): MethodShare[] {
  const paid = paidSales(uniqueBookings(rows));
  const counts = new Map<string | null, number>();
  for (const row of paid) {
    const method = row.metodo ?? null;
    counts.set(method, (counts.get(method) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([method, count]) => ({
      method,
      label: method === null ? 'Sin dato' : (METHOD_LABELS[method] ?? method),
      count,
      share: count / paid.length,
    }))
    .sort((a, b) => b.count - a.count || rank(a.method) - rank(b.method));
}

/** Qué parte de las reservas pagadas se pagó con Nequi o Daviplata. */
export function walletShare(shares: MethodShare[]): number {
  return shares.filter((s) => s.method !== null && WALLETS.includes(s.method)).reduce((sum, s) => sum + s.share, 0);
}
