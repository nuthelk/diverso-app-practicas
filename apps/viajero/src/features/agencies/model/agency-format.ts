import { AgencySort, LABEL_AGENCY_SORT, valuesOf, type AgencySummary } from '@/core';
import type { SegmentOption } from '@/ui/components/motion';

import type { ReviewFilter } from '../view-models/useAgencyReviewsViewModel';

/**
 * Textos de la lista y la página de agencias (`FinalAgencias`, `FinalAgencia`). Puros: la vista solo
 * los pinta.
 */

/** Opciones del segmentado «Ordenar agencias» (Puntaje / Más planes / Nombre), en el orden de `AgencySort`. */
export const AGENCY_SORT_OPTIONS: readonly SegmentOption<AgencySort>[] = valuesOf(AgencySort).map((value) => ({
  value,
  label: LABEL_AGENCY_SORT[value],
}));

/**
 * El contador de la cabecera («11 verificadas»). `agencias_publicas` solo devuelve agencias
 * habilitadas (verificadas y con el RNT vigente), así que todas las de la lista lo están.
 */
export function verifiedCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'verificada' : 'verificadas'}`;
}

/**
 * El contador de la cabecera con el buscador (L28). Sin buscar, el total («11 verificadas»). Buscando,
 * cuántas coinciden DE las verificadas («3 de 11 verificadas»): «N verificadas» es un dato del
 * directorio (todas las públicas lo están), y bajar a «3 verificadas» diría que solo hay tres; pero
 * quien busca necesita saber cuántas quedaron.
 */
export function agencyCountLabel({ shown, total, searching }: { shown: number; total: number; searching: boolean }): string {
  return searching ? `${shown} de ${verifiedCountLabel(total)}` : verifiedCountLabel(total);
}

/** El mensaje de «Sin resultados» del buscador, con lo buscado (sin los espacios de los bordes). */
export function noAgencyMatchesMessage(query: string): string {
  return `No encontramos agencias con «${query.trim()}». Prueba con otro nombre o municipio.`;
}

/** «4.7 (17)»; null sin reseñas (la vista dice «Nueva»: un 0.0 sería engañoso). */
export function agencyRatingLabel(agency: Pick<AgencySummary, 'rating' | 'ratingText' | 'reviewsTotal'>): string | null {
  return agency.rating === null ? null : `${agency.ratingText} (${agency.reviewsTotal})`;
}

/**
 * Nombre accesible de la tarjeta de la lista: el lector lee la tarjeta entera como un botón, así que
 * el nombre lleva también el sello, el puntaje, la ciudad y los planes («Café y Montaña Tours,
 * verificada RNT, puntaje 4.7 con 17 reseñas, Fredonia, 3 planes»).
 */
export function agencyAccessibilityLabel(agency: AgencySummary): string {
  const reviews = `${agency.reviewsTotal} ${agency.reviewsTotal === 1 ? 'reseña' : 'reseñas'}`;
  const score = agency.rating === null ? 'nueva' : `puntaje ${agency.ratingText} con ${reviews}`;
  return [agency.name, 'verificada RNT', score, agency.city, agency.plansText].filter((part) => part !== '').join(', ');
}

/** «1 reseña» / «20 reseñas». */
export function reviewCountText(count: number): string {
  return `${count} ${count === 1 ? 'reseña' : 'reseñas'}`;
}

/** «1 reseña verificada» / «25 reseñas verificadas» (la cabecera de todas las reseñas). */
export function verifiedReviewsText(count: number): string {
  return count === 1 ? '1 reseña verificada' : `${count} reseñas verificadas`;
}

/** Nombre accesible de la barra de un puntaje: «13 reseñas de 5 estrellas», «2 reseñas de 1 estrella». */
export function reviewsPerStarLabel(count: number, stars: number): string {
  return `${reviewCountText(count)} de ${stars} ${stars === 1 ? 'estrella' : 'estrellas'}`;
}

/** El botón al final de la sección: «Ver las 20 reseñas»; con una sola, «Ver la reseña». */
export function seeAllReviewsLabel(total: number): string {
  return total === 1 ? 'Ver la reseña' : `Ver las ${total} reseñas`;
}

/** Nombre accesible de un filtro de reseñas: «Todas, 25 reseñas», «Malecón y lancha, 1 reseña». */
export function reviewFilterAccessibilityLabel(filter: ReviewFilter): string {
  return `${filter.title}, ${reviewCountText(filter.count)}`;
}
