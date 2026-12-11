import { useId, type Dispatch, type SetStateAction } from 'react';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Field from '@/shared/ui/Field';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { useMeetingPointLocation, type AddressLookup } from '../../hooks/useMeetingPointLocation';
import { coordinatesText } from '../../model/meeting-point';
import type { PlanDraft } from '../../model/plan';
import MeetingPointLocation from './MeetingPointLocation';
import Section from './Section';

/**
 * Dónde se encuentra el grupo: a la izquierda el mapa de OpenStreetMap con el pin (opcional) y a la derecha la
 * dirección escrita, qué hay marcado en el mapa, «Quitar ubicación» y en qué va la dirección que busca el mapa. La
 * dirección escrita y el pin son independientes: el mapa solo la sugiere (`useMeetingPointLocation`).
 */
export default function MeetingPointSection({ d, setD }: { d: PlanDraft; setD: Dispatch<SetStateAction<PlanDraft>> }) {
  const uid = useId();
  const { coordinates, lookup, pick, clear, applySuggestion } = useMeetingPointLocation(d, setD);

  return (
    <Section section="meetingPoint" description="Dónde se reúne el grupo antes de salir.">
      <div className="grid items-start gap-5 @xl:grid-cols-[7fr_5fr]">
        <MeetingPointLocation coordinates={coordinates} onPick={pick} describedBy={`${uid}-state`} />
        <div className="min-w-0 space-y-3">
          <Field
            label="Dirección o referencia"
            help="Como la buscaría el viajero: calle, parque, local o un punto conocido."
            control={(attrs) => (
              <input
                {...attrs}
                value={d.meetingPoint}
                onChange={(e) => {
                  const meetingPoint = e.target.value;
                  setD((d) => ({ ...d, meetingPoint }));
                }}
                className="field"
              />
            )}
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p id={`${uid}-state`} className="flex min-w-0 flex-1 basis-[200px] items-center gap-2 text-detail text-ink-2">
              <Icon path={ICONS.map} className="size-4 shrink-0" />
              {coordinates ? `Ubicación en el mapa: ${coordinatesText(coordinates)}` : 'Sin ubicación en el mapa.'}
            </p>
            {coordinates && (
              <button type="button" className="btn btn-text btn-sm" onClick={clear}>
                Quitar ubicación
              </button>
            )}
          </div>
          <LookupStatus lookup={lookup} onApply={applySuggestion} />
        </div>
      </div>
    </Section>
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
            <button type="button" className="btn btn-text btn-sm text-primary" onClick={onApply}>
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
