import type { Dispatch, SetStateAction } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import type { ItineraryStep, PlanDraft } from '../../model/plan';
import Section from './Section';

export default function ItinerarySection({ d, setD }: { d: PlanDraft; setD: Dispatch<SetStateAction<PlanDraft>> }) {
  /** Reemplaza el paso `i` con una copia nueva (el borrador no se muta). */
  const changeStep = (i: number, change: Partial<ItineraryStep>) =>
    setD((d) => ({ ...d, itinerary: d.itinerary.map((p, j) => (j === i ? { time: p.time, activity: p.activity, ...change } : p)) }));

  return (
    <Section title="Itinerario">
      <div className="space-y-2">
        {d.itinerary.map((step, i) => (
          // Sin clave propia: cada fila es la posición i.
          <div key={i} className="flex items-center gap-2">
            <input
              value={step.time}
              onChange={(e) => changeStep(i, { time: e.target.value })}
              className="campo cifra w-24 shrink-0 text-center"
              placeholder="07:00"
              aria-label={`Hora del paso ${i + 1}`}
            />
            <input
              value={step.activity}
              onChange={(e) => changeStep(i, { activity: e.target.value })}
              className="campo"
              placeholder="Actividad"
              aria-label={`Actividad del paso ${i + 1}`}
            />
            <button
              type="button"
              className="grid size-11 shrink-0 place-items-center rounded-pildora text-tinta-2 transition-colors hover:bg-heliconia-bg hover:text-heliconia"
              aria-label={`Quitar paso ${i + 1}`}
              onClick={() => setD((d) => ({ ...d, itinerary: d.itinerary.filter((_, j) => j !== i) }))}
            >
              <Icon path={ICONS.trash} className="size-4" />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="btn btn-texto -ml-3 mt-3 text-helecho"
        onClick={() => setD((d) => ({ ...d, itinerary: [...d.itinerary, { time: '', activity: '' }] }))}
      >
        <Icon path={ICONS.plus} className="size-4" />
        Agregar paso
      </button>
    </Section>
  );
}
