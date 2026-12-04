/**
 * El pin del punto de encuentro: coordenadas del mapa (OpenStreetMap) que se guardan en
 * `plans.punto_encuentro_lat` numeric(8,6) y `plans.punto_encuentro_lng` numeric(9,6) (0027), las dos o ninguna.
 * La dirección escrita (`meetingPoint`) es aparte: el mapa solo la sugiere.
 */

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** Sin pin, el mapa arranca mostrando Colombia. */
export const COLOMBIA_VIEW = { center: { latitude: 4.6, longitude: -74.1 }, zoom: 6 } as const;

/** El acercamiento al abrir el mapa sobre un pin ya marcado (se ve la cuadra). */
export const PIN_ZOOM = 16;

/** Seis decimales (~11 cm): lo que guardan las columnas; un valor con más decimales se redondea igual en la base. */
export function roundCoordinate(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

/**
 * La longitud dentro de −180…180 (como `LatLng.wrap()` de Leaflet): al desplazar el mapa más allá del antimeridiano
 * Leaflet entrega longitudes como 284.84, que la base rechaza (check de rango, o desborde del numeric).
 */
export function wrapLongitude(longitude: number): number {
  if (longitude === 180) return 180;
  return ((((longitude + 180) % 360) + 360) % 360) - 180;
}

/** Los rangos que exige la base: latitud −90…90 y longitud −180…180, y números finitos. */
export function isValidCoordinates(c: Coordinates): boolean {
  return (
    Number.isFinite(c.latitude) &&
    Number.isFinite(c.longitude) &&
    c.latitude >= -90 &&
    c.latitude <= 90 &&
    c.longitude >= -180 &&
    c.longitude <= 180
  );
}

/** Un punto del mapa listo para guardar (longitud normalizada, 6 decimales), o null si no es un punto válido. */
export function toCoordinates(latitude: number, longitude: number): Coordinates | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const c = { latitude: roundCoordinate(latitude), longitude: roundCoordinate(wrapLongitude(longitude)) };
  return isValidCoordinates(c) ? c : null;
}

/** Dos columnas que pueden venir vacías (o como texto, si el numeric llega así): las dos o ninguna. */
export function coordinatesFromPair(latitude: unknown, longitude: unknown): Coordinates | null {
  const asNumber = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : Number.NaN);
  if (latitude == null || longitude == null) return null;
  const c = { latitude: asNumber(latitude), longitude: asNumber(longitude) };
  return isValidCoordinates(c) ? c : null;
}

/** «6.23384, -75.15981»: las coordenadas para mostrarlas (5 decimales, ~1 m). */
export function coordinatesText(c: Coordinates): string {
  return `${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)}`;
}

/**
 * La dirección que encontró el mapa llena «Punto de encuentro» solo si el campo está vacío o tiene, sin cambios, la
 * que puso el mapa la vez anterior (`lastFromMap`). Lo que escribió la agencia nunca se pisa: en zonas rurales la
 * dirección del mapa puede ser imprecisa.
 */
export function shouldFillAddress(current: string, lastFromMap: string | null): boolean {
  return current.trim() === '' || (lastFromMap !== null && current === lastFromMap);
}

/** El pin quedó fuera de rango (no debería pasar con el mapa): no se manda a la base. */
export const COORDINATES_ERROR = 'La ubicación del mapa no es válida. Vuelve a marcarla.';

/** El `data-field` del botón del mapa: el resumen de errores lleva el foco ahí. */
export const MEETING_POINT_MAP_FIELD = 'meetingPointMap';
