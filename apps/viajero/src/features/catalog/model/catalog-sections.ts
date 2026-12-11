import {
  ExperienceCategory,
  isSameDay,
  localDate,
  LONG_DAY_NAMES,
  LONG_MONTH_NAMES,
  todayInBogota,
  valuesOf,
  type Plan,
  type PlanDate,
} from '@/core';
// De `routes` directo (no del índice de `@/router`, que trae el guard): como `navigation/open-plan.ts`.
import type { PlanSectionKey } from '@/router/routes';

export type { PlanSectionKey };

/** Como mucho tantas tarjetas por carril; «Ver todos» (`/planes/[seccion]`) las lista todas. */
export const SECTION_RAIL_LIMIT = 10;

/** Un plan de una sección. En «Para este fin de semana», con su salida del fin de semana. */
export interface SectionEntry {
  readonly plan: Plan;
  /** La salida cuyos cupos muestra la tarjeta (solo en el fin de semana: la primera del sábado o domingo). */
  readonly departure?: PlanDate;
}

/** Sección de planes en un carril, con «Ver todos». */
export interface PlanSection {
  readonly key: PlanSectionKey;
  readonly title: string;
  readonly subtitle: string;
  /** Todos los planes de la sección, ya ordenados (lo que lista «Ver todos»). */
  readonly entries: readonly SectionEntry[];
  /** Los primeros [SECTION_RAIL_LIMIT]: los del carril. */
  readonly rail: readonly SectionEntry[];
}

/** Mosaico de una categoría: la foto del plan mejor calificado de la categoría (null = el emoji). */
export interface CategoryTileEntry {
  readonly category: ExperienceCategory;
  readonly photo: string | null;
}

/** «Explora por categoría»: un mosaico por categoría con planes; tocarlo elige el chip. */
export interface CategoriesSection {
  readonly key: 'categories';
  readonly title: string;
  readonly tiles: readonly CategoryTileEntry[];
}

export type CatalogSection = PlanSection | CategoriesSection;
export type CatalogSectionKey = CatalogSection['key'];

const TITLES: Record<CatalogSectionKey, string> = {
  weekend: 'Para este fin de semana',
  mostBooked: 'Lo más reservado',
  shortTrips: 'En pocas horas',
  categories: 'Explora por categoría',
  topRated: 'Mejor calificados',
};

/** El título de una sección (también el de su lista `/planes/[seccion]`, aunque hoy no tenga planes). */
export function sectionTitle(key: CatalogSectionKey): string {
  return TITLES[key];
}

/** «En pocas horas»: hasta medio día y sin dormir afuera. */
const SHORT_TRIP_MAX_HOURS = 6;
/** «Mejor calificados»: desde este puntaje y con al menos tantas reseñas. */
const TOP_RATED_MIN_RATING = 4.8;
const TOP_RATED_MIN_REVIEWS = 3;

/** Orden de las comparaciones: descendente por [value] (a igual valor, la siguiente regla). */
const desc = (value: (p: Plan) => number) => (a: Plan, b: Plan) => value(b) - value(a);
const asc = (value: (p: Plan) => number) => (a: Plan, b: Plan) => value(a) - value(b);
function by<T>(...rules: ((a: T, b: T) => number)[]) {
  return (a: T, b: T) => {
    for (const rule of rules) {
      const result = rule(a, b);
      if (result !== 0) return result;
    }
    return 0;
  };
}
const byRating = desc((p) => p.averageRating);
const byReviews = desc((p) => p.reviewsCount);

/**
 * Los días del fin de semana de esta semana en Bogotá: de lunes a viernes, el sábado y el domingo
 * que vienen; el sábado, hoy y mañana; el domingo, solo hoy. Medianoches locales, como `PlanDate.date`.
 */
export function weekendDays(now: Date): Date[] {
  const today = todayInBogota(now);
  const day = (offset: number) => localDate(today.getFullYear(), today.getMonth() + 1, today.getDate() + offset);
  const weekday = today.getDay();
  if (weekday === 0) return [today];
  if (weekday === 6) return [today, day(1)];
  return [day(6 - weekday), day(7 - weekday)];
}

/** «domingo 29» o, con [withMonth], «domingo 29 de noviembre». */
function dayLabel(day: Date, withMonth: boolean): string {
  const base = `${LONG_DAY_NAMES[day.getDay()]} ${day.getDate()}`;
  return withMonth ? `${base} de ${LONG_MONTH_NAMES[day.getMonth()]}` : base;
}

/** «Salen el domingo 29 de noviembre», «Salen el sábado 28 y el domingo 29 de noviembre» (o con los dos meses). */
function weekendSubtitle(days: readonly Date[]): string {
  const [first, second] = days;
  if (!first) return '';
  if (!second) return `Salen el ${dayLabel(first, true)}`;
  const sameMonth = first.getMonth() === second.getMonth();
  return `Salen el ${dayLabel(first, !sameMonth)} y el ${dayLabel(second, true)}`;
}

/** Puntaje como lo muestran las tarjetas («5.0», «4.8»). */
const shownRating = (plan: Plan) => plan.averageRating.toFixed(1);

/**
 * Subtítulo calculado de una sección con [entries]: el fin de semana nombra los días en que salen
 * sus planes (todas sus salidas reservables de ese fin de semana, no solo la primera); «Mejor
 * calificados» dice «5 estrellas» solo si todos redondean a 5.0. Las demás tienen uno fijo.
 */
export function sectionSubtitle(key: PlanSectionKey, entries: readonly SectionEntry[], now: Date): string {
  switch (key) {
    case 'weekend': {
      const departures = entries.flatMap((e) => e.plan.availableDatesAt(now));
      return weekendSubtitle(weekendDays(now).filter((day) => departures.some((d) => isSameDay(d.date, day))));
    }
    case 'mostBooked':
      return 'Los que más viajeros eligen y reseñan';
    case 'shortTrips':
      return 'Medio día o menos, sin dormir afuera';
    case 'topRated':
      return entries.every((e) => shownRating(e.plan) === '5.0')
        ? '5 estrellas en reseñas verificadas'
        : '4.8 estrellas o más en reseñas verificadas';
  }
}

function planSection(key: PlanSectionKey, entries: SectionEntry[], now: Date): PlanSection | null {
  if (entries.length === 0) return null;
  return {
    key,
    title: TITLES[key],
    subtitle: sectionSubtitle(key, entries, now),
    entries,
    rail: entries.slice(0, SECTION_RAIL_LIMIT),
  };
}

/** Los planes que cumplen [rule], en el orden de [order] (estable: a igualdad, el del servidor). */
function pick(plans: readonly Plan[], rule: (p: Plan) => boolean, order: (a: Plan, b: Plan) => number): SectionEntry[] {
  return plans
    .filter(rule)
    .sort(order)
    .map((plan) => ({ plan }));
}

/**
 * Secciones de Explorar (D-e) sobre lo que trae `catalog.search({})`, con el reloj [now] (nada lee
 * la hora del dispositivo). Solo cuentan las salidas reservables (`availableDatesAt(now)`: con
 * cupos y que aún no partieron, hora de Bogotá): un plan sin ninguna no entra en ninguna sección
 * (no se podría reservar). Una sección vacía no se devuelve. Orden: el del mockup.
 *
 * - «Para este fin de semana»: con salida el sábado o domingo de esta semana (`weekendDays`); por
 *   la primera de esas salidas y luego calificación. Cada plan lleva esa salida (su insignia).
 * - «Lo más reservado»: con reseñas (proxy de reservas, OK-6); por reseñas y luego calificación.
 * - «En pocas horas»: `durationHours <= 6` y sin hospedaje; por calificación y luego las más cortas.
 * - «Explora por categoría»: las categorías con planes, en el orden de `ExperienceCategory`, con la
 *   foto del mejor calificado que tenga una.
 * - «Mejor calificados»: `reviewsCount >= 3` y `averageRating >= 4.8`; por calificación y reseñas.
 */
export function buildCatalogSections(plans: readonly Plan[], now: Date): CatalogSection[] {
  const departuresOf = new Map(plans.map((p) => [p, p.availableDatesAt(now)] as const));
  const bookable = plans.filter((p) => departuresOf.get(p)!.length > 0);

  const days = weekendDays(now);
  const weekendDeparture = (p: Plan) => departuresOf.get(p)!.find((d) => days.some((day) => isSameDay(d.date, day)));
  const weekend = bookable
    .map((plan) => ({ plan, departure: weekendDeparture(plan) }))
    .filter((e): e is { plan: Plan; departure: PlanDate } => e.departure !== undefined)
    .sort(by((a, b) => a.departure.date.getTime() - b.departure.date.getTime(), (a, b) => byRating(a.plan, b.plan)));

  const mostBooked = pick(bookable, (p) => p.reviewsCount > 0, by(byReviews, byRating));
  const shortTrips = pick(
    bookable,
    (p) => p.durationHours <= SHORT_TRIP_MAX_HOURS && !p.includesLodging,
    by(byRating, asc((p) => p.durationHours)),
  );
  const topRated = pick(
    bookable,
    (p) => p.reviewsCount >= TOP_RATED_MIN_REVIEWS && p.averageRating >= TOP_RATED_MIN_RATING,
    by(byRating, byReviews),
  );

  const tiles = valuesOf(ExperienceCategory).flatMap((category): CategoryTileEntry[] => {
    const inCategory = bookable.filter((p) => p.category === category);
    if (inCategory.length === 0) return [];
    const withPhoto = inCategory.filter((p) => p.mainPhoto !== null).sort(by(byRating, byReviews));
    return [{ category, photo: withPhoto[0]?.mainPhoto ?? null }];
  });
  const categories: CategoriesSection | null = tiles.length > 0 ? { key: 'categories', title: TITLES.categories, tiles } : null;

  return [
    planSection('weekend', weekend, now),
    planSection('mostBooked', mostBooked, now),
    planSection('shortTrips', shortTrips, now),
    categories,
    planSection('topRated', topRated, now),
  ].filter((s): s is CatalogSection => s !== null);
}

/** La sección [key] de [sections] (para `/planes/[seccion]`), o null si hoy no tiene planes. */
export function findPlanSection(sections: readonly CatalogSection[], key: PlanSectionKey): PlanSection | null {
  return sections.find((s): s is PlanSection => s.key === key) ?? null;
}
