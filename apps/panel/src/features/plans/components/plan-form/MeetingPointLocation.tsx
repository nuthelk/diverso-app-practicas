import { lazy, Suspense, useRef, useState } from 'react';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Spinner from '@/shared/ui/Spinner';
import { MEETING_POINT_MAP_FIELD, type Coordinates } from '../../model/meeting-point';

// Leaflet (y su CSS) solo se descargan cuando se muestra el mapa.
const MeetingPointMap = lazy(() => import('./MeetingPointMap'));

/**
 * La zona del mapa del punto de encuentro. Si el plan ya tiene pin, el mapa se monta de una (centrado en el pin); si
 * no, un recuadro con «Ubicar en el mapa» lo monta en su lugar, y queda montado aunque se quite la ubicación (para
 * volver a marcarla). Es el destino del resumen de errores cuando el pin no es válido (`data-field`).
 */
export default function MeetingPointLocation({
  coordinates,
  onPick,
  describedBy,
}: {
  coordinates: Coordinates | null;
  onPick: (c: Coordinates) => void;
  /** El texto que dice qué hay marcado (va con el botón «Ubicar en el mapa»). */
  describedBy: string;
}) {
  // El formulario se dibuja con el plan ya cargado: las coordenadas guardadas están desde el primer dibujo.
  const [shown, setShown] = useState(coordinates !== null);
  const area = useRef<HTMLDivElement>(null);
  const afterRender = useAfterRender();

  function show() {
    setShown(true);
    // El botón desaparece: el foco pasa a la zona del mapa en vez de perderse.
    afterRender(() => area.current?.focus());
  }

  return (
    <div
      ref={area}
      data-field={MEETING_POINT_MAP_FIELD}
      tabIndex={-1}
      role="group"
      aria-label="Mapa del punto de encuentro"
      className="min-w-0 space-y-1.5 rounded-leaf-sm"
    >
      {shown ? (
        <>
          <Suspense
            fallback={
              <div role="status" className="grid h-72 place-items-center rounded-leaf-sm border border-line bg-fog-2">
                <span className="flex items-center gap-2 text-detail text-ink-2">
                  <Spinner className="size-5" />
                  Cargando el mapa…
                </span>
              </div>
            }
          >
            <MeetingPointMap coordinates={coordinates} onPick={onPick} />
          </Suspense>
          <p className="text-note text-ink-2">
            {/* La entidad y no el carácter: el chequeo de diseño (design.test.ts) lo cuenta como emoji. */}
            Mapa y direcciones: &copy;{' '}
            <a className="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
              OpenStreetMap contributors
            </a>
            {' '}(Nominatim).
          </p>
        </>
      ) : (
        <div className="flex h-72 flex-col items-center justify-center gap-3 rounded-leaf-sm border border-line bg-fog-2 p-6 text-center">
          <Icon path={ICONS.map} className="size-8 text-ink-2" />
          <p className="max-w-[40ch] text-detail text-ink-2">
            Marca el punto exacto para que el viajero llegue sin perderse. Es opcional.
          </p>
          <button type="button" className="btn btn-secondary btn-sm" aria-describedby={describedBy} onClick={show}>
            Ubicar en el mapa
          </button>
        </div>
      )}
    </div>
  );
}
