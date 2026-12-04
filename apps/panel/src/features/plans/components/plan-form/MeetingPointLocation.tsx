import { lazy, Suspense, useId, useState, type Dispatch, type SetStateAction } from 'react';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Spinner from '@/shared/ui/Spinner';
import { useMeetingPointLocation, type AddressLookup } from '../../hooks/useMeetingPointLocation';
import { MEETING_POINT_MAP_FIELD, coordinatesText } from '../../model/meeting-point';
import type { PlanDraft } from '../../model/plan';

// Leaflet (y su CSS) solo se descargan cuando la agencia abre el mapa.
const MeetingPointMap = lazy(() => import('./MeetingPointMap'));

/**
 * El pin del punto de encuentro en un mapa de OpenStreetMap: qué hay marcado, abrir o cerrar el mapa, quitar la
 * ubicación y en qué va la dirección que busca el mapa. La dirección escrita sigue siendo el campo «Punto de encuentro».
 */
export default function MeetingPointLocation({ d, setD }: { d: PlanDraft; setD: Dispatch<SetStateAction<PlanDraft>> }) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const { coordinates, lookup, pick, clear, applySuggestion } = useMeetingPointLocation(d, setD);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p id={`${uid}-state`} className="flex min-w-0 flex-1 basis-[220px] items-center gap-2 text-detail text-ink-2">
          <Icon path={ICONS.map} className="size-4 shrink-0" />
          {coordinates ? `Ubicación en el mapa: ${coordinatesText(coordinates)}` : 'Sin ubicación en el mapa.'}
        </p>
        <button
          type="button"
          data-field={MEETING_POINT_MAP_FIELD}
          className="btn btn-secondary btn-sm"
          aria-expanded={open}
          aria-controls={`${uid}-map`}
          aria-describedby={`${uid}-state`}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? 'Cerrar el mapa' : coordinates ? 'Cambiar en el mapa' : 'Ubicar en el mapa'}
        </button>
        {coordinates && (
          <button type="button" className="btn btn-text btn-sm" onClick={clear}>
            Quitar ubicación
          </button>
        )}
      </div>

      <LookupStatus lookup={lookup} onApply={applySuggestion} />

      {open && (
        <div id={`${uid}-map`} className="space-y-1.5">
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
            <MeetingPointMap coordinates={coordinates} onPick={pick} />
          </Suspense>
          <p className="text-note text-ink-2">
            {/* La entidad y no el carácter: el chequeo de diseño (design.test.ts) lo cuenta como emoji. */}
            Mapa y direcciones: &copy;{' '}
            <a className="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
              OpenStreetMap contributors
            </a>
            {' '}(Nominatim).
          </p>
        </div>
      )}
    </div>
  );
}

/** En qué va la dirección del último punto: se anuncia sin mover el foco y nunca bloquea el guardado. */
function LookupStatus({ lookup, onApply }: { lookup: AddressLookup; onApply: () => void }) {
  return (
    <>
      <div role="status" className="text-detail">
        {lookup.status === 'loading' && <p className="text-ink-2">Buscando la dirección de este punto…</p>}
        {lookup.status === 'filled' && (
          <p className="text-ink-2">Revisa la dirección que puso el mapa y ajústala si hace falta.</p>
        )}
        {lookup.status === 'suggested' && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="min-w-0 flex-1 text-ink-2">El mapa encontró: {lookup.address}</p>
            <button type="button" className="btn btn-text btn-sm text-fern" onClick={onApply}>
              Usar esta dirección
            </button>
          </div>
        )}
      </div>
      {lookup.status === 'failed' && (
        <ErrorAlert className="text-detail">No pudimos obtener la dirección. Escríbela a mano.</ErrorAlert>
      )}
    </>
  );
}
