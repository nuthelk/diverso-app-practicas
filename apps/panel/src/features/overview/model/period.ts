/**
 * El período del Resumen: un solo rango de días (`yyyy-mm-dd`, día de calendario de Bogotá) que filtra las salidas y el
 * dinero. Sale de un atajo, de un día, de una semana (lunes a domingo) o de un rango elegidos en el calendario.
 */

import { weekMonday } from '@/features/settlements/model/settlements';
import { bogotaDate } from '@/features/plans/model/plan';
import { monthEnd, monthStart, MONTHS, shortRange, longRange, addDays, daysIn } from './dates';

export type Preset = 'today' | 'thisWeek' | 'thisMonth' | 'next30';
export type PeriodKind = Preset | 'day' | 'week' | 'range';

export interface Period {
  kind: PeriodKind;
  from: string;
  to: string;
}

/** Los atajos del calendario, con el texto de sus botones. */
export const PRESETS: { kind: Preset; text: string }[] = [
  { kind: 'today', text: 'Hoy' },
  { kind: 'thisWeek', text: 'Esta semana' },
  { kind: 'thisMonth', text: 'Este mes' },
  { kind: 'next30', text: 'Próximos 30 días' },
];

/** Lo que muestra el Resumen al abrirlo y a lo que vuelve «Quitar filtro». */
const INITIAL: Preset = 'thisMonth';

export function presetPeriod(kind: Preset, today = new Date()): Period {
  const day = bogotaDate(today);
  switch (kind) {
    case 'today':
      return { kind, from: day, to: day };
    case 'thisWeek': {
      const monday = weekMonday(day);
      return { kind, from: monday, to: addDays(monday, 6) };
    }
    case 'thisMonth':
      return { kind, from: monthStart(day), to: monthEnd(day) };
    case 'next30':
      return { kind, from: day, to: addDays(day, 29) };
  }
}

/** El período inmediatamente anterior y del mismo largo (para la variación de las cifras): «Este mes» de 30 días se compara con los 30 días previos. */
export function previousPeriod(p: Pick<Period, 'from' | 'to'>): { from: string; to: string } {
  return { from: addDays(p.from, -daysIn(p.from, p.to)), to: addDays(p.from, -1) };
}

export const initialPeriod = (today = new Date()) => presetPeriod(INITIAL, today);

/** ¿Es el período con el que abre el Resumen (no hay un filtro de fecha que quitar)? */
export const isInitialPeriod = (p: Period) => p.kind === INITIAL;

export const dayPeriod = (day: string): Period => ({ kind: 'day', from: day, to: day });

/** La semana de lunes a domingo que contiene ese día. */
export function weekPeriod(day: string): Period {
  const monday = weekMonday(day);
  return { kind: 'week', from: monday, to: addDays(monday, 6) };
}

/** Un rango entre dos días en cualquier orden; si es el mismo día, es un día. */
export function rangePeriod(a: string, b: string): Period {
  const [from, to] = a <= b ? [a, b] : [b, a];
  return from === to ? dayPeriod(from) : { kind: 'range', from, to };
}

/**
 * El texto del chip: «Este mes · 1–30 nov», «jue 5 nov», «Semana 2–8 nov» o «5–12 nov». Fuera del año en curso suma el
 * año para que no haya duda.
 */
export function chipText(p: Period, today = new Date()): string {
  const range = shortRange(p.from, p.to);
  const preset = PRESETS.find((a) => a.kind === p.kind);
  const base = preset ? `${preset.text} · ${range}` : p.kind === 'week' ? `Semana ${range}` : range;
  const year = bogotaDate(today).slice(0, 4);
  return p.from.slice(0, 4) === year && p.to.slice(0, 4) === year ? base : `${base} ${p.to.slice(0, 4)}`;
}

/** «Noviembre de 2026» para el mes; «Del 5 al 12 de noviembre» o «Jueves 5 de noviembre» para lo demás. */
export function periodTitle(p: Period): string {
  if (p.kind !== 'thisMonth') return longRange(p.from, p.to);
  const month = MONTHS[Number(p.from.slice(5, 7)) - 1];
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} de ${p.from.slice(0, 4)}`;
}

/** Para «No hay salidas …»: «de noviembre de 2026», «del jueves 5 de noviembre» o «del 5 al 12 de noviembre». */
export function periodPhrase(p: Period): string {
  if (p.kind === 'thisMonth') return `de ${MONTHS[Number(p.from.slice(5, 7)) - 1]} de ${p.from.slice(0, 4)}`;
  const text = longRange(p.from, p.to);
  return text.startsWith('Del ') ? `del ${text.slice(4)}` : `del ${text.toLowerCase()}`;
}
