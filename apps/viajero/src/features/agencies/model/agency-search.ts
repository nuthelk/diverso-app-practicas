import { normalizeSearch, type AgencySummary } from '@/core';

/**
 * Buscador de la pestaña «Agencias» (L28): en el cliente, porque `agencias_publicas` ya devuelve la
 * lista entera y es corta. Compara nombre y municipio sin tildes ni mayúsculas con `normalizeSearch`,
 * la misma normalización del buscador de Explorar y de la columna `plans.busqueda` (0011), así
 * «jerico» encuentra «Jericó». Puras: el VM las usa y la vista solo pinta el resultado.
 */

/** El texto donde se busca: nombre y municipio, normalizados. */
function searchableText(agency: Pick<AgencySummary, 'name' | 'city'>): string {
  return normalizeSearch(`${agency.name} ${agency.city}`);
}

/**
 * Si [agency] coincide con [query]: cada palabra de lo escrito (normalizado) está en el nombre o en el
 * municipio, en cualquier orden («tours jardin» encuentra a «Café y Montaña Tours» de Jardín). Vacío,
 * solo espacios o solo comodines (`%`, `_`, `*`, que `normalizeSearch` vuelve espacios): todas.
 */
export function matchesAgencyQuery(agency: Pick<AgencySummary, 'name' | 'city'>, query: string): boolean {
  const text = normalizeSearch(query);
  if (text === '') return true;
  const haystack = searchableText(agency);
  return text.split(' ').every((word) => haystack.includes(word));
}

/** Las de [agencies] que coinciden con [query], en el mismo orden (el orden lo pone el segmentado). */
export function filterAgencies<T extends Pick<AgencySummary, 'name' | 'city'>>(agencies: readonly T[], query: string): T[] {
  return agencies.filter((agency) => matchesAgencyQuery(agency, query));
}
