/**
 * Cliente de Nominatim (geocodificación de OpenStreetMap): de un punto del mapa a una dirección escrita.
 *
 * Política de uso — https://operations.osmfoundation.org/policies/nominatim/ — que este módulo DEBE respetar:
 *  - Como máximo 1 petición por segundo para TODA la aplicación: todas pasan por una sola fila (`schedule`) creada a
 *    nivel de módulo, no por componente; nunca hay dos en vuelo.
 *  - Nada de autocompletar ni de pedir mientras se escribe o se arrastra: el panel pide una sola vez por clic o al
 *    soltar el pin. Si algún día se agrega «Buscar dirección» (`/search`), solo al enviar el formulario.
 *  - Caché de resultados: el mismo punto (coordenadas redondeadas a 5 decimales, ~1 m) no se vuelve a pedir.
 *  - Atribución visible: junto al mapa se muestra «© OpenStreetMap contributors».
 *  - Identificarse: el navegador no deja fijar User-Agent, así que identifica a la app el Referer. No se lo esconde: la
 *    petición pide `strict-origin-when-cross-origin` (manda el origen del panel) aunque la página cambiara su
 *    Referrer-Policy, y el panel no sirve `Referrer-Policy: no-referrer`.
 * Si un día el uso crece (muchas agencias a la vez) hay que pasar a un servidor propio o a un proveedor pago.
 */

import { createRequestThrottle, type RequestThrottle } from '@/shared/lib/request-throttle';

const REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';

/** El intervalo mínimo entre peticiones que fija la política. */
const MIN_INTERVAL_MS = 1000;

/** Cuántos puntos recuerda la caché (los más viejos se olvidan primero). */
const CACHE_SIZE = 200;

/** Lo que usamos de la respuesta de `/reverse?format=jsonv2`. */
export interface NominatimPlace {
  name?: string;
  display_name?: string;
  address?: Partial<
    Record<
      'road' | 'house_number' | 'neighbourhood' | 'suburb' | 'quarter' | 'city' | 'town' | 'village' | 'hamlet' | 'municipality' | 'state',
      string
    >
  > &
    Record<string, string | undefined>;
  error?: string;
}

/**
 * La dirección corta para el campo «Punto de encuentro»: el nombre del lugar, la vía con su placa («Calle 10 # 43-21»),
 * el barrio, el municipio y el departamento; sin código postal ni país. Sin esos datos, `display_name`.
 */
export function formatAddress(place: NominatimPlace): string | null {
  const a = place.address ?? {};
  const houseNumber = a.house_number?.trim();
  const street = a.road
    ? houseNumber
      ? `${a.road} ${houseNumber.startsWith('#') ? '' : '# '}${houseNumber}`
      : a.road
    : undefined;
  // El nombre de una vía es la vía misma («Calle 31»): no se repite delante de «Calle 31 # 10-20».
  const name = place.name && street?.startsWith(place.name) ? undefined : place.name;
  const parts = [
    name,
    street,
    a.neighbourhood ?? a.suburb ?? a.quarter,
    a.city ?? a.town ?? a.village ?? a.hamlet ?? a.municipality,
    a.state,
  ]
    .map((p) => p?.trim())
    .filter((p): p is string => !!p);
  const unique = parts.filter((p, i) => parts.indexOf(p) === i);
  if (unique.length > 0) return unique.join(', ');
  return place.display_name?.trim() || null;
}

export interface Point {
  latitude: number;
  longitude: number;
}

export interface NominatimClient {
  /**
   * La dirección de un punto, o null si ahí no hay una (en el mar). Lanza si Nominatim no responde bien (sin conexión,
   * 429 por exceso, 403 por bloqueo, 5xx): quien la usa pide escribir la dirección a mano.
   */
  reverse: (point: Point, options?: { signal?: AbortSignal }) => Promise<string | null>;
}

export function createNominatimClient({ fetch, schedule }: { fetch: typeof globalThis.fetch; schedule: RequestThrottle }): NominatimClient {
  const cache = new Map<string, string | null>();

  function remember(key: string, address: string | null) {
    cache.set(key, address);
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value as string);
  }

  return {
    async reverse(point, options = {}) {
      const lat = point.latitude.toFixed(5);
      const lon = point.longitude.toFixed(5);
      const key = `${lat},${lon}`;
      if (cache.has(key)) return cache.get(key) ?? null;

      const params = new URLSearchParams({ format: 'jsonv2', lat, lon, 'accept-language': 'es', zoom: '18' });
      const place = await schedule(async () => {
        const response = await fetch(`${REVERSE_URL}?${params}`, {
          signal: options.signal,
          referrerPolicy: 'strict-origin-when-cross-origin',
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error(`Nominatim respondió ${response.status}`);
        return (await response.json()) as NominatimPlace;
      }, options.signal);

      const address = place.error ? null : formatAddress(place);
      remember(key, address);
      return address;
    },
  };
}

/** El cliente de toda la app: una sola fila y una sola caché, las compartan los componentes que las compartan. */
const client = createNominatimClient({
  fetch: (input, init) => globalThis.fetch(input, init),
  schedule: createRequestThrottle(MIN_INTERVAL_MS),
});

export const reverseGeocode: NominatimClient['reverse'] = (point, options) => client.reverse(point, options);
