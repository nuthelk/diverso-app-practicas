import { AgencySort, LABEL_AGENCY_SORT, valuesOf, type AgencySummary } from '@/core';
import type { SegmentOption } from '@/ui/components/motion';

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
