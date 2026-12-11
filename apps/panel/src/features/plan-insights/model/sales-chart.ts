/** El gráfico «Ventas por mes»: una barra por mes (también los meses sin ventas) y un eje «redondo» de cuatro tramos. */

import { MONTHS } from '@/features/overview/model/dates';
import { bogotaDate } from '@/features/plans/model/plan';
import { monthLabel, type MonthSales } from './buyers';

export interface MonthBar {
  /** yyyy-mm del viaje. */
  month: string;
  /** «Octubre 2026». */
  label: string;
  amount: number;
  bookings: number;
  /** «ago»: el nombre corto del mes, bajo la barra. */
  short: string;
  /** Es el mes de hoy en Bogotá: la barra que se resalta. */
  current: boolean;
}

/** El mes siguiente de un `yyyy-mm`. */
function nextMonth(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}`;
}

/**
 * Una barra por mes desde el primero hasta el último con ventas: los meses del medio sin ventas van en cero para que el eje
 * no engañe. Sin ventas no hay barras.
 */
export function monthBars(months: MonthSales[], now = new Date()): MonthBar[] {
  if (months.length === 0) return [];
  const sold = new Map(months.map((m) => [m.key, m]));
  const today = bogotaDate(now).slice(0, 7);
  const last = months[months.length - 1].key;
  const bars: MonthBar[] = [];
  for (let month = months[0].key; month <= last; month = nextMonth(month)) {
    const { amount, bookings } = sold.get(month) ?? { amount: 0, bookings: 0 };
    const short = MONTHS[Number(month.slice(5, 7)) - 1].slice(0, 3);
    bars.push({ month, label: monthLabel(month), amount, bookings, short, current: month === today });
  }
  return bars;
}

/** Los tramos que se prueban en cada orden de magnitud, de menor a mayor. */
const STEP_MULTIPLIERS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
/** El tramo más pequeño del eje: sin ventas el eje no se queda en cero. */
const MIN_STEP = 50_000;
const SEGMENTS = 4;

/** El eje: el tope «redondo» (cuatro tramos iguales) que contiene la barra más alta y sus marcas, de arriba abajo hasta 0. */
export function chartScale(max: number): { top: number; ticks: number[] } {
  const needed = Math.max(max / SEGMENTS, MIN_STEP);
  const magnitude = 10 ** Math.floor(Math.log10(needed));
  const step = Math.round(STEP_MULTIPLIERS.map((m) => m * magnitude).find((candidate) => candidate >= needed) ?? 10 * magnitude);
  return { top: step * SEGMENTS, ticks: Array.from({ length: SEGMENTS + 1 }, (_, i) => step * (SEGMENTS - i)) };
}

const decimal = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

/** La marca del eje: «$ 1,5 M», «$ 500 mil» y «0». */
export function compactMoney(amount: number): string {
  if (amount === 0) return '0';
  return amount >= 1_000_000 ? `$ ${decimal(amount / 1_000_000)} M` : `$ ${decimal(amount / 1000)} mil`;
}
