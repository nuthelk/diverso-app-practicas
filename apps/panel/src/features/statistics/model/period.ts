/**
 * El período de Estadísticas: un rango de días (`yyyy-mm-dd`, día de calendario de Bogotá) que acota los VIAJES (la
 * fecha de la salida), la misma convención del Resumen y de Ventas. Sale de un atajo («30 días», «3 meses», «6 meses»)
 * o de un rango elegido a mano. Cada período se compara con el anterior del mismo largo.
 */

import { bogotaDate } from '@/features/plans/model/plan';
import { addDays, addMonths, MONTHS, monthEnd, monthStart, toDate } from '@/features/overview/model/dates';

export type StatsPreset = 'days30' | 'months3' | 'months6';
export type StatsPeriodKind = StatsPreset | 'custom';

/** Dos días de calendario, los dos incluidos. */
export interface DateRange {
  from: string;
  to: string;
}

export interface StatsPeriod extends DateRange {
  kind: StatsPeriodKind;
}

/** Los atajos, con el texto de sus chips. */
export const PRESETS: { kind: StatsPreset; text: string }[] = [
  { kind: 'days30', text: '30 días' },
  { kind: 'months3', text: '3 meses' },
  { kind: 'months6', text: '6 meses' },
];

/** Con lo que abre la página (el diseño «Tablero ejecutivo» parte de seis meses). */
const INITIAL: StatsPreset = 'months6';

/** Un rango personalizado puede tener hasta dos años (731 días): más que eso, el gráfico mensual ya no se lee. */
export const MAX_CUSTOM_DAYS = 731;

const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const NUMBER_WORDS = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];

/**
 * «30 días»: los 30 días de viaje que terminan hoy (Bogotá), hoy incluido. «3 meses» y «6 meses»: meses de calendario
 * completos, el actual incluido hasta su último día (cuenta también los viajes ya vendidos de lo que queda del mes).
 */
export function presetPeriod(kind: StatsPreset, today = new Date()): StatsPeriod {
  const day = bogotaDate(today);
  switch (kind) {
    case 'days30':
      return { kind, from: addDays(day, -29), to: day };
    case 'months3':
      return { kind, from: monthStart(addMonths(monthStart(day), -2)), to: monthEnd(day) };
    case 'months6':
      return { kind, from: monthStart(addMonths(monthStart(day), -5)), to: monthEnd(day) };
  }
}

export const initialPeriod = (today = new Date()) => presetPeriod(INITIAL, today);

export const customPeriod = (from: string, to: string): StatsPeriod => ({ kind: 'custom', from, to });

/** Cuántos días tiene el rango, con los dos extremos (al mediodía: un cambio de horario no corre la cuenta). */
export function daysIn({ from, to }: DateRange): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000) + 1;
}

/** Cuántos meses de calendario completos son (del 1 al último día); null si el rango no está alineado a meses. */
export function monthsIn({ from, to }: DateRange): number | null {
  if (from !== monthStart(from) || to !== monthEnd(to)) return null;
  return (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1;
}

export const inRange = (day: string, { from, to }: DateRange) => day >= from && day <= to;

/**
 * El período de la comparación: el del mismo largo justo antes. Si son meses completos, los mismos meses anteriores
 * (seis meses contra los seis anteriores, aunque tengan otro número de días); si no, los mismos días anteriores.
 */
export function previousPeriod(range: DateRange): DateRange {
  const months = monthsIn(range);
  const to = addDays(range.from, -1);
  if (months !== null) return { from: monthStart(addMonths(range.from, -months)), to };
  return { from: addDays(range.from, -daysIn(range)), to };
}

/** Lo que está mal en el rango personalizado y en qué campo decirlo, o null si se puede consultar. */
export function customRangeIssue({ from, to }: DateRange): { field: 'from' | 'to'; message: string } | null {
  if (!from) return { field: 'from', message: 'Elige la fecha «Desde».' };
  if (!to) return { field: 'to', message: 'Elige la fecha «Hasta».' };
  if (from > to) return { field: 'to', message: 'La fecha «Hasta» no puede ser anterior a «Desde».' };
  if (daysIn({ from, to }) > MAX_CUSTOM_DAYS) return { field: 'to', message: 'Elige un rango de hasta dos años.' };
  return null;
}

const year = (iso: string) => iso.slice(0, 4);
const monthName = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];
const shortMonth = (iso: string) => SHORT_MONTHS[Number(iso.slice(5, 7)) - 1];
const dayNumber = (iso: string) => Number(iso.slice(8, 10));

/** «de junio a noviembre de 2026», «de febrero de 2026» o «de diciembre de 2025 a enero de 2026». */
function monthsPhrase({ from, to }: DateRange): string {
  if (from.slice(0, 7) === to.slice(0, 7)) return `de ${monthName(from)} de ${year(from)}`;
  if (year(from) === year(to)) return `de ${monthName(from)} a ${monthName(to)} de ${year(to)}`;
  return `de ${monthName(from)} de ${year(from)} a ${monthName(to)} de ${year(to)}`;
}

/** «del 10 de noviembre de 2026», «del 10 al 12 de noviembre de 2026», «del 5 de octubre al 3 de noviembre de 2026»… */
function daysPhrase({ from, to }: DateRange): string {
  if (from === to) return `del ${dayNumber(from)} de ${monthName(from)} de ${year(from)}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `del ${dayNumber(from)} al ${dayNumber(to)} de ${monthName(to)} de ${year(to)}`;
  if (year(from) === year(to)) return `del ${dayNumber(from)} de ${monthName(from)} al ${dayNumber(to)} de ${monthName(to)} de ${year(to)}`;
  return `del ${dayNumber(from)} de ${monthName(from)} de ${year(from)} al ${dayNumber(to)} de ${monthName(to)} de ${year(to)}`;
}

/** «dic 2025 – may 2026», «jun – ago 2026» o «ene 2026». */
function shortMonths({ from, to }: DateRange): string {
  if (from.slice(0, 7) === to.slice(0, 7)) return `${shortMonth(from)} ${year(from)}`;
  if (year(from) === year(to)) return `${shortMonth(from)} – ${shortMonth(to)} ${year(to)}`;
  return `${shortMonth(from)} ${year(from)} – ${shortMonth(to)} ${year(to)}`;
}

/** «9 nov 2026», «7–9 nov 2026», «5 sep – 4 oct 2026» o «26 dic 2025 – 4 ene 2026». */
function shortDays({ from, to }: DateRange): string {
  if (from === to) return `${dayNumber(from)} ${shortMonth(from)} ${year(from)}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${dayNumber(from)}–${dayNumber(to)} ${shortMonth(to)} ${year(to)}`;
  if (year(from) === year(to)) return `${dayNumber(from)} ${shortMonth(from)} – ${dayNumber(to)} ${shortMonth(to)} ${year(to)}`;
  return `${dayNumber(from)} ${shortMonth(from)} ${year(from)} – ${dayNumber(to)} ${shortMonth(to)} ${year(to)}`;
}

/** «el mes anterior», «los seis meses anteriores», «el día anterior», «los 30 días anteriores». */
function previousWords(range: DateRange): string {
  const months = monthsIn(range);
  if (months !== null) {
    if (months === 1) return 'el mes anterior';
    return `los ${NUMBER_WORDS[months] ?? months} meses anteriores`;
  }
  const days = daysIn(range);
  return days === 1 ? 'el día anterior' : `los ${days} días anteriores`;
}

/**
 * La línea bajo el título: qué viajes se cuentan y con qué se comparan. «EcoAndes Viajes: viajes de junio a noviembre
 * de 2026, comparados con los seis meses anteriores (dic 2025 – may 2026).»
 */
export function periodSummary(agencyName: string, period: DateRange, previous: DateRange): string {
  const months = monthsIn(period) !== null;
  const phrase = months ? monthsPhrase(period) : daysPhrase(period);
  const before = months ? shortMonths(previous) : shortDays(previous);
  return `${agencyName}: viajes ${phrase}, comparados con ${previousWords(period)} (${before}).`;
}
