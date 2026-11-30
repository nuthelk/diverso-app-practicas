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
