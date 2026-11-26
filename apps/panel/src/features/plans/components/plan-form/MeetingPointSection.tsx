import type { Dispatch, SetStateAction } from 'react';
import Field from '@/shared/ui/Field';
import type { PlanDraft } from '../../model/plan';
import type { PolicyErrors } from '../../model/policy';
import PlanPhotos from './PlanPhotos';
import CancellationPolicy from './CancellationPolicy';
import Section from './Section';

export default function MeetingPointSection({
  d,
  setD,
  errors,
  attempted,
  previewText,
}: {
  d: PlanDraft;
  setD: Dispatch<SetStateAction<PlanDraft>>;
  errors: PolicyErrors;
  attempted: boolean;
  previewText: string;
}) {
  /** Las fotos son una parte del borrador: su setter cambia solo `d.fotos`. */
  const setPhotos: Dispatch<SetStateAction<string[]>> = (change) =>
    setD((d) => ({ ...d, photos: typeof change === 'function' ? change(d.photos) : change }));

  return (
    <Section title="Encuentro, cancelación y fotos">
      <div className="space-y-3">
        <div className="grid items-start gap-3 min-[640px]:grid-cols-[1fr_180px]">
          <Field
            label="Punto de encuentro"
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
          <Field
            label="Hora de salida (hora de Colombia) *"
            error={attempted ? errors.departureTime : undefined}
            control={(attrs) => (
              <input
                {...attrs}
                data-campo="departureTime"
                type="time"
                required
                value={d.departureTime}
                onChange={(e) => {
                  const departureTime = e.target.value;
                  setD((d) => ({ ...d, departureTime }));
                }}
                className="field figure"
              />
            )}
          />
        </div>
        <CancellationPolicy d={d} setD={setD} errors={errors} attempted={attempted} previewText={previewText} />
        <PlanPhotos photos={d.photos} setPhotos={setPhotos} />
      </div>
    </Section>
  );
}
