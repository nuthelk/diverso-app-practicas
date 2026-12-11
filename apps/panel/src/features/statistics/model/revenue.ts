/**
 * El gráfico «Ingresos netos por mes»: una barra por mes (o por semana, en períodos de hasta 62 días: con «30 días» dos
 * barras de medio mes no dirían nada) con el saldo de la agencia, las reservas y los viajeros PAGADOS cuyos viajes
 * caen en ese tramo. La línea de referencia es el promedio por mes (o por semana) del período anterior.
 */

import { paidSales, type SaleRow } from '@/features/sales/model/sales';
import { weekMonday } from '@/features/settlements/model/settlements';
import { addDays, addMonths, MONTHS, monthEnd } from '@/features/overview/model/dates';
import { daysIn, inRange, monthsIn, type DateRange } from './period';
import { uniqueBookings } from './sales-figures';

export type BucketUnit = 'week' | 'month';

/** Hasta este largo (dos meses) el gráfico va por semana. */
export const WEEKLY_UP_TO_DAYS = 62;

/** Días de un mes promedio: para pasar a meses un período que no empieza el 1 o no termina el último día. */
const AVERAGE_MONTH_DAYS = 365.25 / 12;

const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export interface RevenueBucket {
  from: string;
  to: string;
  /** Lo que va bajo la barra: «Jun», «Dic 2025», «5–11 oct», «26 oct – 1 nov». */
  label: string;
  /** Para el nombre accesible del gráfico: «junio», «del 5 al 11 de octubre». */
  spokenLabel: string;
  net: number;
  bookings: number;
  travelers: number;
}

export const bucketUnit = (range: DateRange): BucketUnit => (daysIn(range) <= WEEKLY_UP_TO_DAYS ? 'week' : 'month');

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const month = (iso: string) => Number(iso.slice(5, 7)) - 1;
const day = (iso: string) => Number(iso.slice(8, 10));

function monthBucket(from: string, range: DateRange): Pick<RevenueBucket, 'from' | 'to' | 'label' | 'spokenLabel'> {
  const withYear = range.from.slice(0, 4) !== range.to.slice(0, 4);
  const year = from.slice(0, 4);
  return {
    from,
    to: monthEnd(from),
    label: capitalize(SHORT_MONTHS[month(from)]) + (withYear ? ` ${year}` : ''),
    spokenLabel: MONTHS[month(from)] + (withYear ? ` de ${year}` : ''),
  };
}

function weekBucket(from: string, to: string): Pick<RevenueBucket, 'from' | 'to' | 'label' | 'spokenLabel'> {
  if (from === to) return { from, to, label: `${day(from)} ${SHORT_MONTHS[month(from)]}`, spokenLabel: `el ${day(from)} de ${MONTHS[month(from)]}` };
  const sameMonth = month(from) === month(to);
  return {
    from,
    to,
    label: sameMonth
      ? `${day(from)}–${day(to)} ${SHORT_MONTHS[month(to)]}`
      : `${day(from)} ${SHORT_MONTHS[month(from)]} – ${day(to)} ${SHORT_MONTHS[month(to)]}`,
    spokenLabel: sameMonth
      ? `del ${day(from)} al ${day(to)} de ${MONTHS[month(to)]}`
      : `del ${day(from)} de ${MONTHS[month(from)]} al ${day(to)} de ${MONTHS[month(to)]}`,
  };
}

/** Los tramos vacíos que cubren el período: meses de calendario o semanas de lunes a domingo, recortados al período. */
function emptyBuckets(range: DateRange, unit: BucketUnit): RevenueBucket[] {
  const buckets: RevenueBucket[] = [];
  let start = range.from;
  while (start <= range.to) {
    const end = unit === 'month' ? monthEnd(start) : addDays(weekMonday(start), 6);
    const to = end < range.to ? end : range.to;
    const base = unit === 'month' ? monthBucket(`${start.slice(0, 7)}-01`, range) : weekBucket(start, to);
    buckets.push({ ...base, from: start, to, net: 0, bookings: 0, travelers: 0 });
    start = unit === 'month' ? addMonths(`${start.slice(0, 7)}-01`, 1) : addDays(to, 1);
  }
  return buckets;
}

/** Saldo, reservas y viajeros pagados de cada tramo del período (por la fecha del viaje; una vez por reserva). */
export function revenueBuckets(rows: SaleRow[], range: DateRange): RevenueBucket[] {
  const buckets = emptyBuckets(range, bucketUnit(range));
  for (const row of paidSales(uniqueBookings(rows))) {
    if (!inRange(row.fecha, range)) continue;
    const bucket = buckets.find((b) => row.fecha >= b.from && row.fecha <= b.to);
    if (!bucket) continue;
    bucket.net += row.saldo_agencia;
    bucket.bookings += 1;
    bucket.travelers += row.pax;
  }
  return buckets;
}

/** El tramo que contiene el día de hoy (el que sigue en curso); null si hoy cae fuera del período. */
export function currentBucketIndex(buckets: RevenueBucket[], today: string): number | null {
  const index = buckets.findIndex((b) => today >= b.from && today <= b.to);
  return index === -1 ? null : index;
}

/**
 * Cuánto fue [total] por mes o por semana a lo largo de [range]: con meses completos, entre el número de meses; si no,
 * entre los meses (o semanas) que equivalen sus días.
 */
export function averagePerUnit(total: number, range: DateRange, unit: BucketUnit): number {
  if (total === 0) return 0;
  if (unit === 'week') return total / (daysIn(range) / 7);
  return total / (monthsIn(range) ?? daysIn(range) / AVERAGE_MONTH_DAYS);
}
