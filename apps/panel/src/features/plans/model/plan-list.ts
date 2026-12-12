/**
 * La lista de planes: el filtro por estado con sus conteos, la búsqueda y las próximas salidas que cada tarjeta muestra
 * como chips. Todo se calcula en el cliente sobre los planes que ya trae `mySales()`.
 */

import { dateTile, reservedSeats } from './plan-dates';
import { hasDeparted, isCancelled, type Plan } from './plan';

/** «Todos / Publicados / Sin publicar» (un borrador es un plan «sin publicar»). */
export type PlanFilter = 'all' | 'published' | 'draft';

export const PLAN_FILTERS: { value: PlanFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'published', label: 'Publicados' },
  { value: 'draft', label: 'Sin publicar' },
];

/** Cuántos planes tiene cada opción del filtro. */
export function planCounts(plans: Pick<Plan, 'estado'>[]): Record<PlanFilter, number> {
  const published = plans.filter((p) => p.estado === 'publicado').length;
  return { all: plans.length, published, draft: plans.length - published };
}

/** Sin mayúsculas ni tildes: «PEÑOL» y «penol» son lo mismo al buscar. */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Los planes del estado elegido cuyo título o destino contiene la búsqueda; sin búsqueda, solo se filtra por estado. */
export function filterPlans<T extends Pick<Plan, 'estado' | 'titulo' | 'destino'>>(plans: T[], filter: PlanFilter, query: string): T[] {
  const needle = fold(query.trim());
  return plans.filter((p) => {
    if (filter === 'published' && p.estado !== 'publicado') return false;
    if (filter === 'draft' && p.estado !== 'borrador') return false;
    return needle === '' || fold(`${p.titulo} ${p.destino}`).includes(needle);
  });
}

/** Cuántas salidas próximas se muestran como chip en la tarjeta; el resto se resume en «+N». */
export const VISIBLE_CHIPS = 2;

export interface DepartureChip {
  /** El id de la fecha. */
  id: string;
  /** «sáb 12» */
  label: string;
  sold: number;
  capacity: number;
  full: boolean;
}

/**
 * Las primeras salidas próximas del plan (sin canceladas ni las que ya partieron), en orden, y cuántas más hay. A
 * diferencia de `upcomingDates`, una salida llena sigue siendo próxima: la tarjeta la marca «Lleno».
 */
export function departureChips(plan: Plan, now = new Date()): { chips: DepartureChip[]; more: number } {
  const upcoming = plan.plan_dates
    .filter((d) => !isCancelled(d) && !hasDeparted(plan, d, now))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const chips = upcoming.slice(0, VISIBLE_CHIPS).map((d) => {
    const tile = dateTile(d.fecha);
    return {
      id: d.id,
      label: `${tile.weekday} ${tile.day}`,
      sold: reservedSeats(d),
      capacity: d.cupo_total,
      full: d.cupo_disponible <= 0,
    };
  });
  return { chips, more: upcoming.length - chips.length };
}
