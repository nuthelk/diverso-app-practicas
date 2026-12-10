import { localDate } from './dates';

/**
 * Cuentas de calendario sobre días de calendario (hora local, meses de 1 a 12; ver `dates.ts`).
 * La semana empieza el domingo, como el calendario de «Fecha del plan».
 */

/** Días del mes [month] de [year]: febrero tiene 29 en los bisiestos. */
export function daysInMonth(year: number, month: number): number {
  return localDate(year, month + 1, 0).getDate();
}

/** Casillas vacías antes del día 1 de [month]: 0 si cae en domingo, 6 si cae en sábado. */
export function weekdayOffset(year: number, month: number): number {
  return localDate(year, month, 1).getDay();
}

/** Las casillas del mes: `null` por cada vacía de la primera semana y luego los días del 1 al último. */
export function monthCells(year: number, month: number): (number | null)[] {
  return [
    ...Array.from({ length: weekdayOffset(year, month) }, () => null),
    ...Array.from({ length: daysInMonth(year, month) }, (_, i) => i + 1),
  ];
}
