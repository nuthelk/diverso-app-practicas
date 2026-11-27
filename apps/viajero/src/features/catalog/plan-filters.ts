import { normalizeSearch, type CatalogSort, type ExperienceCategory, type Plan } from '@/core';

/** Los filtros de la hoja «Filtros» (destino, precio máximo por persona, fecha); null = sin filtro. */
export interface SheetFilters {
  readonly destination: string | null;
  readonly maxPrice: number | null;
  readonly date: Date | null;
}

/** Lo que se busca en una lista de planes: el texto del buscador, el chip de categoría y la hoja. */
export interface PlanQuery extends SheetFilters {
  readonly text: string;
  readonly category: ExperienceCategory | null;
}

export const NO_PLAN_QUERY: PlanQuery = { text: '', category: null, destination: null, maxPrice: null, date: null };

/** Cuántos filtros de la hoja están activos (la insignia de «Filtros»); texto y categoría no cuentan. */
export function countActiveFilters({ destination, maxPrice, date }: SheetFilters): number {
  return (destination !== null ? 1 : 0) + (maxPrice !== null ? 1 : 0) + (date !== null ? 1 : 0);
}

/** El texto donde busca el buscador: título, destino y resumen, como la columna `plans.busqueda` (0011). */
function searchableText(plan: Plan): string {
  return normalizeSearch(`${plan.title} ${plan.destination} ${plan.summary}`);
}

/**
 * Si [plan] cumple [query] con el reloj [now]: lo mismo que filtra `catalog.search` en el servidor,
 * para las listas que ya tienen sus planes en memoria (T8). El texto se compara sin tildes ni
 * mayúsculas (`normalizeSearch`, espacios o comodines solos no filtran), el destino es exacto, el
 * precio máximo es inclusive y la fecha pide una salida reservable ese día (con cupos y que aún no
 * partió, hora de Bogotá).
 */
export function matchesPlanQuery(plan: Plan, query: PlanQuery, now: Date): boolean {
  const text = normalizeSearch(query.text);
  if (text !== '' && !searchableText(plan).includes(text)) return false;
  if (query.category !== null && plan.category !== query.category) return false;
  if (query.destination !== null && plan.destination !== query.destination) return false;
  if (query.maxPrice !== null && plan.priceCop > query.maxPrice) return false;
  if (query.date !== null && !plan.hasDepartureOn(query.date, now)) return false;
  return true;
}

/** Nombre de cada orden del catálogo en el botón (`FinalPlanesAgencia`). */
export const SORT_LABELS: Record<CatalogSort, string> = {
  rating: 'Mejor calificados',
  priceAsc: 'Menor precio',
  priceDesc: 'Mayor precio',
  newest: 'Más recientes',
};

/**
 * Orden de una lista de planes en el cliente: `featured` es el de su origen (el del carril de la
 * sección, o la calificación en la agencia) y los otros dos, por precio.
 */
export type PlanListSort = 'featured' | 'priceAsc' | 'priceDesc';

const NEXT_LIST_SORT: Record<PlanListSort, PlanListSort> = {
  featured: 'priceAsc',
  priceAsc: 'priceDesc',
  priceDesc: 'featured',
};

/** El botón de orden va en círculo: destacado → Menor precio → Mayor precio → destacado. */
export function nextPlanListSort(sort: PlanListSort): PlanListSort {
  return NEXT_LIST_SORT[sort];
}

/** [entries] en el orden [sort], sin tocar la lista recibida (estable: a igual precio, el de origen). */
export function sortEntries<T extends { readonly plan: Plan }>(entries: readonly T[], sort: PlanListSort): T[] {
  const sorted = [...entries];
  if (sort === 'priceAsc') sorted.sort((a, b) => a.plan.priceCop - b.plan.priceCop);
  if (sort === 'priceDesc') sorted.sort((a, b) => b.plan.priceCop - a.plan.priceCop);
  return sorted;
}
