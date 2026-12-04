import { useEffect, useRef } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { COLOMBIA_VIEW, PIN_ZOOM, toCoordinates, type Coordinates } from '../../model/meeting-point';

/**
 * Teselas raster de OpenStreetMap con su URL canónica (sin subdominios a/b/c). Política de uso:
 * https://operations.osmfoundation.org/policies/tiles/ — atribución visible, zoom máximo 19, el navegador manda el
 * Referer y guarda en caché; nada de descargas masivas.
 */
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Un pin propio (SVG en un divIcon): el ícono por defecto de Leaflet busca imágenes que el empaquetador no copia. */
const PIN_ICON = L.divIcon({
  className: 'meeting-point-pin',
  html:
    '<svg width="32" height="42" viewBox="0 0 32 42" aria-hidden="true">' +
    '<path d="M16 1C7.7 1 1 7.6 1 15.8 1 27 16 41 16 41s15-14 15-25.2C31 7.6 24.3 1 16 1z" ' +
    'style="fill: var(--heliconia); stroke: var(--surface); stroke-width: 2" />' +
    '<circle cx="16" cy="16" r="5.5" style="fill: var(--surface)" /></svg>',
  iconSize: [32, 42],
  iconAnchor: [16, 41],
});

/**
 * El mapa (Leaflet + OpenStreetMap) para marcar el punto de encuentro: un clic en el mapa o soltar el pin arrastrado
 * llama `onPick` UNA vez (nunca mientras se arrastra) con la longitud normalizada (`wrap()`) y 6 decimales. Se carga
 * diferido (`lazy`) desde `MeetingPointLocation`: Leaflet y su CSS no pesan en la primera carga del panel.
 */
export default function MeetingPointMap({
  coordinates,
  onPick,
}: {
  coordinates: Coordinates | null;
  onPick: (c: Coordinates) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  // Los oyentes de Leaflet se registran una vez: leen siempre el `onPick` más reciente.
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  /** Dónde abrir: el pin guardado o, sin pin, Colombia (solo al crear el mapa). */
  const initialView = useRef(coordinates);

  function pick(latlng: L.LatLng) {
    const wrapped = latlng.wrap();
    const c = toCoordinates(wrapped.lat, wrapped.lng);
    if (c) onPickRef.current(c);
  }

  useEffect(() => {
    const start = initialView.current;
    const map = L.map(container.current!, {
      center: start ? [start.latitude, start.longitude] : [COLOMBIA_VIEW.center.latitude, COLOMBIA_VIEW.center.longitude],
      zoom: start ? PIN_ZOOM : COLOMBIA_VIEW.zoom,
    });
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => pick(e.latlng));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // El pin sigue a las coordenadas del borrador (marcar, quitar ubicación).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!coordinates) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    const latlng = L.latLng(coordinates.latitude, coordinates.longitude);
    if (markerRef.current) {
      markerRef.current.setLatLng(latlng);
      return;
    }
    const marker = L.marker(latlng, { icon: PIN_ICON, draggable: true, title: 'Punto de encuentro', alt: 'Punto de encuentro' });
    marker.on('dragend', () => pick(marker.getLatLng())); // una vez al soltar, no mientras se arrastra
    marker.addTo(map);
    markerRef.current = marker;
  }, [coordinates]);

  return (
    <div className="space-y-2">
      {/* `isolate`: los z-index internos de Leaflet (400–1000) no tapan la cabecera, los diálogos ni las listas. */}
      <div
        ref={container}
        className="isolate h-72 w-full overflow-hidden rounded-leaf-sm border border-line bg-fog-2"
        role="region"
        aria-label="Mapa para ubicar el punto de encuentro"
      ></div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-detail text-ink-2">
        <span className="min-w-0 flex-1">
          Haz clic en el mapa o arrastra el pin. Con el teclado, mueve el mapa con las flechas y marca el centro.
        </span>
        <button
          type="button"
          className="btn btn-text btn-sm text-fern"
          onClick={() => mapRef.current && pick(mapRef.current.getCenter())}
        >
          Marcar el centro del mapa
        </button>
      </div>
    </div>
  );
}
