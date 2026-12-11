/** La variación de las cifras frente al período anterior y la línea de tendencia de cada una dentro del período. */

import { paidSales, type SaleRow } from '@/features/sales/model/sales';
import { plural } from '@/shared/lib/format';
import { daysIn } from './dates';
import { activeDepartures, type Departure } from './departures';
import type { Period } from './period';

/** Cuánto cambió una cifra: «18 %» y si subió o bajó (el signo va en `direction`, no en el texto). */
export interface Change {
  delta: string;
  direction: 'up' | 'down';
}

/** Porcentaje que subió o bajó una cifra. Null si no hay con qué comparar (el período anterior fue 0) o no cambió. */
export function percentChange(current: number, previous: number): Change | null {
  if (previous <= 0) return null;
  const percent = Math.round((Math.abs(current - previous) / previous) * 100);
  return percent === 0 ? null : { delta: `${percent} %`, direction: current > previous ? 'up' : 'down' };
}

/** Puntos porcentuales que subió o bajó la ocupación. Null si no había cupos antes (`previous` null) o no cambió. */
export function pointsChange(current: number, previous: number | null): Change | null {
  if (previous === null) return null;
  const points = Math.round(Math.abs(current - previous));
  return points === 0 ? null : { delta: `${points} ${plural(points, 'pt', 'pts')}`, direction: current > previous ? 'up' : 'down' };
}

/** La serie (un punto por tramo del período) de cada cifra con línea de tendencia. */
export interface Trends {
  sold: number[];
  toReceive: number[];
  travelers: number[];
  /** Solo los tramos con cupos: un tramo sin salidas no es una ocupación del 0 %. */
  occupancy: number[];
}

/** Puntos que tiene una tendencia como máximo: más no se distinguen en una línea de tarjeta. */
const MAX_POINTS = 12;

/**
 * Las cifras del período repartidas en tramos de días seguidos (un día cada uno hasta 12 días; si no, 12 tramos). Con
 * lo que ya está cargado: las ventas pagadas por fecha del viaje y los viajeros y cupos de las salidas, sin canceladas.
 */
export function periodTrends(departures: Departure[], sales: SaleRow[], period: Pick<Period, 'from' | 'to'>): Trends {
  const days = daysIn(period.from, period.to);
  const count = Math.min(days, MAX_POINTS);
  /** A qué tramo pertenece un día; -1 si cae fuera del período. */
  const bucketOf = (date: string) =>
    date < period.from || date > period.to ? -1 : Math.floor(((daysIn(period.from, date) - 1) * count) / days);
  const series = () => Array<number>(count).fill(0);

  const sold = series();
  const toReceive = series();
  for (const v of paidSales(sales)) {
    const i = bucketOf(v.fecha);
    if (i < 0) continue;
    sold[i] += v.monto_total;
    toReceive[i] += v.saldo_agencia;
  }

  const travelers = series();
  const spots = series();
  for (const d of activeDepartures(departures)) {
    const i = bucketOf(d.date);
    if (i < 0) continue;
    travelers[i] += d.booked;
    spots[i] += d.total;
  }
  const occupancy = spots.flatMap((total, i) => (total > 0 ? [Math.round((travelers[i] / total) * 100)] : []));

  return { sold, toReceive, travelers, occupancy };
}
