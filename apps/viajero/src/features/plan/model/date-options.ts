import {
  LONG_DAY_NAMES,
  LONG_MONTH_NAMES,
  SHORT_DAY_NAMES,
  SHORT_MONTH_NAMES,
  type Plan,
  type PlanDate,
} from '@/core';

/** Desde aquí hacia abajo una salida dice «Últimos N cupos» (el `n > 0 && n <= 8` de `FinalPlan`). */
export const FEW_SPOTS = 8;

/** Tono de la píldora de cupos (los de `StatusPill`). */
export type SpotsTone = 'available' | 'fewSpots' | 'soldOut';

export function spotsTone(spots: number): SpotsTone {
  if (spots <= 0) return 'soldOut';
  return spots <= FEW_SPOTS ? 'fewSpots' : 'available';
}

/** «22 cupos», «Últimos 8 cupos», «Último cupo» o «Agotado». */
export function dateSpotsLabel(spots: number): string {
  if (spots <= 0) return 'Agotado';
  if (spots === 1) return 'Último cupo';
  return spots <= FEW_SPOTS ? `Últimos ${spots} cupos` : `${spots} cupos`;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** «Domingo 29 de noviembre» (el `long` del mockup: sin año). */
export function longDateLabel(date: Date): string {
  return `${capitalize(LONG_DAY_NAMES[date.getDay()]!)} ${date.getDate()} de ${LONG_MONTH_NAMES[date.getMonth()]}`;
}

/** Una salida tal como la pintan la barra y la hoja. */
export interface DateOption {
  date: PlanDate;
  /** Tiene cupos (las que ya partieron ni se listan). */
  selectable: boolean;
  tone: SpotsTone;
  spotsLabel: string;
  /** «Domingo 29 de noviembre». */
  longLabel: string;
  /** Caja de la barra: «NOV». */
  month: string;
  /** Caja de la hoja: «DOM». */
  weekday: string;
  day: number;
}

export function dateOption(planDate: PlanDate): DateOption {
  const { date, availableSpots } = planDate;
  return {
    date: planDate,
    selectable: planDate.hasSpots,
    tone: spotsTone(availableSpots),
    spotsLabel: dateSpotsLabel(availableSpots),
    longLabel: longDateLabel(date),
    month: SHORT_MONTH_NAMES[date.getMonth()]!.toUpperCase(),
    weekday: SHORT_DAY_NAMES[date.getDay()]!.toUpperCase(),
    day: date.getDate(),
  };
}

/** Las salidas de un mes: «Noviembre 2026». */
export interface DateMonthGroup {
  /** «2026-11». */
  key: string;
  label: string;
  options: readonly DateOption[];
}

/**
 * Lo que ofrece «Elige la fecha»: las salidas que aún no parten (hora de Bogotá) y que la agencia no
 * canceló (`plan.upcomingDatesAt`), de la más cercana a la más lejana y agrupadas por mes. Las
 * agotadas se listan (el viajero ve que existió esa salida) pero no se pueden elegir; una cancelada no
 * se lista (recuperó sus cupos y se vería disponible).
 */
export function dateGroups(plan: Plan, now: Date): DateMonthGroup[] {
  const upcoming = plan.upcomingDatesAt(now);
  const groups: { key: string; label: string; options: DateOption[] }[] = [];
  for (const planDate of upcoming) {
    const { date } = planDate;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = { key, label: `${capitalize(LONG_MONTH_NAMES[date.getMonth()]!)} ${date.getFullYear()}`, options: [] };
      groups.push(group);
    }
    group.options.push(dateOption(planDate));
  }
  return groups;
}

/** Botón de la hoja: «Mantener esta fecha» o «Elegir domingo 29 de noviembre». */
export function confirmDateLabel(pending: PlanDate | null, current: PlanDate | null): string {
  if (pending === null || pending.id === current?.id) return 'Mantener esta fecha';
  return `Elegir ${longDateLabel(pending.date).toLowerCase()}`;
}
