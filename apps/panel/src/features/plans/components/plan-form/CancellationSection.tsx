import { useId, type Dispatch, type SetStateAction } from 'react';
import Field from '@/shared/ui/Field';
import type { PlanDraft } from '../../model/plan';
import type { PolicyErrors } from '../../model/policy';
import { numberFromInput } from '../number-input';
import Section from './Section';

/**
 * Horas y porcentajes de la política y sus notas, con sus errores (solo tras intentar guardar), y al lado el texto que
 * leerá el viajero, generado desde esos números. La hora de salida, base de la cuenta, está en «Lo esencial».
 */
export default function CancellationSection({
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
  const previewId = useId();
  return (
    <Section
      section="cancellation"
      description="Las horas se cuentan hacia atrás desde la fecha del plan y su hora de salida. Con estos números se calcula el reembolso al cancelar y se escribe el texto que ve el viajero."
    >
      <div className="grid items-start gap-5 @2xl:grid-cols-[7fr_5fr]">
        <div className="@container space-y-4">
          <div className="grid items-start gap-4 @md:grid-cols-2">
            <Field
              className="@md:col-span-2"
              label="Cancelación gratuita hasta (horas antes) *"
              error={attempted ? errors.freeHours : undefined}
              control={(attrs) => (
                <input
                  {...attrs}
                  data-field="freeHours"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={d.freeCancellationHours ?? ''}
                  onChange={(e) => {
                    // Vacío queda en null: `validatePolicy` lo rechaza.
                    const freeCancellationHours = numberFromInput(e.target.value) as number;
                    setD((d) => ({ ...d, freeCancellationHours }));
                  }}
                  className="field"
                />
              )}
            />
            <Field
              label="Reembolso parcial hasta (horas antes)"
              error={attempted ? errors.partialHours : undefined}
              control={(attrs) => (
                <input
                  {...attrs}
                  data-field="partialHours"
                  type="number"
                  min="0"
                  step="1"
                  value={d.partialRefundHours ?? ''}
                  onChange={(e) => {
                    const partialRefundHours = numberFromInput(e.target.value);
                    setD((d) => ({ ...d, partialRefundHours }));
                  }}
                  className="field"
                  placeholder="Opcional"
                />
              )}
            />
            <Field
              label="Porcentaje de reembolso parcial (1–99)"
              error={attempted ? errors.partialPercent : undefined}
              control={(attrs) => (
                <input
                  {...attrs}
                  data-field="partialPercent"
                  type="number"
                  min="1"
                  max="99"
                  step="1"
                  value={d.partialRefundPercent ?? ''}
                  onChange={(e) => {
                    const partialRefundPercent = numberFromInput(e.target.value);
                    setD((d) => ({ ...d, partialRefundPercent }));
                  }}
                  className="field"
                  placeholder="Opcional"
                />
              )}
            />
          </div>
          <Field
            label="Notas de la política (opcional)"
            help="Frases que no cambian el reembolso: se muestran al viajero después de la política."
            error={attempted ? errors.notes : undefined}
            control={(attrs) => (
              <textarea
                {...attrs}
                data-field="notes"
                rows={3}
                value={d.policyNotes}
                onChange={(e) => {
                  const policyNotes = e.target.value;
                  setD((d) => ({ ...d, policyNotes }));
                }}
                className="field resize-none"
                placeholder="Ej.: Avisar restricciones alimentarias."
              />
            )}
          />
        </div>
        <div role="group" aria-labelledby={previewId} className="rounded-card border border-line bg-canvas p-4">
          <h3 id={previewId} className="field-label">
            Lo que verá el viajero
          </h3>
          <p data-testid="policy-text">{previewText}</p>
        </div>
      </div>
    </Section>
  );
}
