/** El calendario de actividad del Resumen: viajeros por día y por semana, la cuadrícula del mes, el teclado y la selección. */

import { weekMonday } from '@/features/settlements/model/settlements';
import { bogotaDate } from '@/features/plans/model/plan';
import { plural } from '@/shared/lib/format';
import { shortDay, longDay, monthEnd, monthStart, MONTHS, rangeText, addDays, addMonths } from './dates';
import { dayPeriod, rangePeriod, chipText, type Period } from './period';

/** 0: salidas sin viajeros; 1: 1–9; 2: 10–19; 3: 20 o más. Fijos, como en el diseño. */
export type Level = 0 | 1 | 2 | 3;

export const travelerLevel = (travelers: number): Level => (travelers >= 20 ? 3 : travelers >= 10 ? 2 : travelers > 0 ? 1 : 0);

/** Las columnas del calendario, de lunes a domingo: la inicial («X» es el miércoles, para no repetir la «M») y el día completo para el lector de pantalla. */
export const WEEKDAYS = [
  ['L', 'lunes'],
  ['M', 'martes'],
  ['X', 'miércoles'],
  ['J', 'jueves'],
  ['V', 'viernes'],
  ['S', 'sábado'],
  ['D', 'domingo'],
] as const;

export interface Activity {
  departures: number;
  travelers: number;
}

/** Salidas y viajeros por día (yyyy-mm-dd); los días sin salidas no están. */
export type DailyActivity = Map<string, Activity>;

/** Una salida cancelada no es actividad: no va a salir. */
export function activityByDay(departures: { date: string; booked: number; cancelled?: boolean }[]): DailyActivity {
  const days: DailyActivity = new Map();
  for (const s of departures) {
    if (s.cancelled) continue;
    const day = days.get(s.date) ?? { departures: 0, travelers: 0 };
    days.set(s.date, { departures: day.departures + 1, travelers: day.travelers + s.booked });
  }
  return days;
}

/** Lo que suman los días de un rango, extremos incluidos. */
export function rangeActivity(activity: DailyActivity, from: string, to: string): Activity {
  const total = { departures: 0, travelers: 0 };
  for (const [day, a] of activity) {
    if (day < from || day > to) continue;
    total.departures += a.departures;
    total.travelers += a.travelers;
  }
  return total;
}

export interface MonthDay extends Activity {
  date: string;
  dayNumber: number;
  /** Es del mes que se está viendo (los demás son de la semana que lo rodea). */
  inMonth: boolean;
  today: boolean;
  level: Level;
  /** Dentro del período elegido. */
  selected: boolean;
  /** Primer o último día del período elegido. */
  edge: boolean;
  /** «Jueves 5 de noviembre: 2 salidas, 12 viajeros». */
  label: string;
}

export interface MonthWeek extends Activity {
  monday: string;
  sunday: string;
  /** El período elegido es exactamente esta semana. */
  selected: boolean;
  /** «Semana del 2 al 8 de noviembre: 2 salidas, 12 viajeros». */
  label: string;
  days: MonthDay[];
}

const summarize = (a: Activity) =>
  a.departures > 0
    ? `${a.departures} ${plural(a.departures, 'salida', 'salidas')}, ${a.travelers} ${plural(a.travelers, 'viajero', 'viajeros')}`
    : 'sin salidas';

/** Las semanas (lunes a domingo) que cubren el mes de `view`, con la actividad de cada día y su marca de selección. */
export function calendarMonth(
  activity: DailyActivity,
  view: string,
  today: Date,
  selection: Pick<Period, 'from' | 'to'>,
): { title: string; weeks: MonthWeek[] } {
  const todayISO = bogotaDate(today);
  const start = monthStart(view);
  const end = monthEnd(view);
  const weeks: MonthWeek[] = [];
  for (let monday = weekMonday(start); monday <= end; monday = addDays(monday, 7)) {
    const sunday = addDays(monday, 6);
    const days = Array.from({ length: 7 }, (_, i): MonthDay => {
      const date = addDays(monday, i);
      const a = activity.get(date) ?? { departures: 0, travelers: 0 };
      return {
        ...a,
        date,
        dayNumber: Number(date.slice(8)),
        inMonth: date >= start && date <= end,
        today: date === todayISO,
        level: travelerLevel(a.travelers),
        selected: date >= selection.from && date <= selection.to,
        edge: date === selection.from || date === selection.to,
        label: `${longDay(date)}${date === todayISO ? ', hoy' : ''}: ${summarize(a)}`,
      };
    });
    const total = { departures: days.reduce((s, d) => s + d.departures, 0), travelers: days.reduce((s, d) => s + d.travelers, 0) };
    weeks.push({
      ...total,
      monday,
      sunday,
      selected: selection.from === monday && selection.to === sunday,
      label: `Semana ${rangeText(monday, sunday).replace(/^Del/, 'del')}: ${summarize(total)}`,
      days,
    });
  }
  const month = MONTHS[Number(start.slice(5, 7)) - 1];
  return { title: `${month.charAt(0).toUpperCase()}${month.slice(1)} de ${start.slice(0, 4)}`, weeks };
}

/** A qué día pasa el foco con una tecla; null si no es una tecla del calendario. */
export function moveFocus(focus: string, key: string): string | null {
  switch (key) {
    case 'ArrowLeft':
      return addDays(focus, -1);
    case 'ArrowRight':
      return addDays(focus, 1);
    case 'ArrowUp':
      return addDays(focus, -7);
    case 'ArrowDown':
      return addDays(focus, 7);
    case 'Home':
      return weekMonday(focus);
    case 'End':
      return addDays(weekMonday(focus), 6);
    case 'PageUp':
      return addMonths(focus, -1);
    case 'PageDown':
      return addMonths(focus, 1);
    default:
      return null;
  }
}

/**
 * Qué pasa al elegir un día: sin modo rango es un período de un día; con él, el primer día queda de ancla (sin período
 * todavía) y el segundo cierra el rango.
 */
export function pickDay(rangeMode: boolean, anchor: string | null, day: string): { period: Period | null; anchor: string | null } {
  if (!rangeMode) return { period: dayPeriod(day), anchor: null };
  if (!anchor) return { period: null, anchor: day };
  return { period: rangePeriod(anchor, day), anchor: null };
}

/** La línea de estado bajo la cuadrícula: qué falta para cerrar un rango o, si no, qué período hay y cuánto suma. */
export function calendarStatus(data: {
  rangeMode: boolean;
  anchor: string | null;
  period: Period;
  activity: DailyActivity;
  today: Date;
}): { title: string | null; text: string } {
  const { rangeMode, anchor, period, activity, today } = data;
  if (anchor) return { title: null, text: `Primer día: ${shortDay(anchor)}. Elige el último día del rango.` };
  if (rangeMode) return { title: null, text: 'Elige el primer día del rango.' };
  const a = rangeActivity(activity, period.from, period.to);
  return {
    title: chipText(period, today),
    text: `${a.departures} ${plural(a.departures, 'salida', 'salidas')} · ${a.travelers} ${plural(a.travelers, 'viajero', 'viajeros')}`,
  };
}
