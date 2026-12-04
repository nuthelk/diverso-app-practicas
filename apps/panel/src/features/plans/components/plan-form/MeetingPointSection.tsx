import type { Dispatch, SetStateAction } from 'react';
import Field from '@/shared/ui/Field';
import type { PlanDraft } from '../../model/plan';
import type { PolicyErrors } from '../../model/policy';
import type { PlanPhotosController } from '../../hooks/usePlanPhotos';
import PlanPhotos from './PlanPhotos';
import CancellationPolicy from './CancellationPolicy';
import MeetingPointLocation from './MeetingPointLocation';
import Section from './Section';

export default function MeetingPointSection({
  d,
  setD,
  errors,
  attempted,
  previewText,
  photos,
}: {
  d: PlanDraft;
  setD: Dispatch<SetStateAction<PlanDraft>>;
  errors: PolicyErrors;
  attempted: boolean;
  previewText: string;
  photos: PlanPhotosController;
}) {
  return (
    <Section title="Encuentro, cancelación y fotos">
      <div className="space-y-3">
        {/* Etiquetas de una línea: los dos campos quedan a la misma altura; la aclaración va como ayuda debajo. */}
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
            label="Hora de salida *"
            help="Hora de Colombia"
            error={attempted ? errors.departureTime : undefined}
            control={(attrs) => (
              <input
                {...attrs}
                data-field="departureTime"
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
        <MeetingPointLocation d={d} setD={setD} />
        <CancellationPolicy d={d} setD={setD} errors={errors} attempted={attempted} previewText={previewText} />
        <PlanPhotos controller={photos} />
      </div>
    </Section>
  );
}
