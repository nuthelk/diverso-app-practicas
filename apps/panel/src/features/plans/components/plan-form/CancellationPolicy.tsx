import type { Dispatch, SetStateAction } from 'react';
import Field from '@/shared/ui/Field';
import type { PlanDraft } from '../../model/plan';
import type { PolicyErrors } from '../../model/policy';
import { numberFromInput } from '../number-input';

/** Horas y porcentajes de la política, sus errores (solo tras intentar guardar) y el texto que leerá el viajero. */
export default function CancellationPolicy({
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
  return (
    <div className="space-y-3 rounded-hoja-chica border border-linea bg-niebla p-4" role="group" aria-label="Política de cancelación">
      <h3 className="text-destacado">Política de cancelación y reembolsos</h3>
      <p className="text-tinta-2">
        Las horas se cuentan hacia atrás desde la fecha del plan y su hora de salida. Con estos números se calcula el
        reembolso al cancelar y se escribe el texto que ve el viajero.
      </p>
      <div className="grid gap-3 min-[640px]:grid-cols-3">
        <Field
          label="Cancelación gratuita hasta (horas antes) *"
          error={attempted ? errors.freeHours : undefined}
          control={(attrs) => (
            <input
              {...attrs}
              data-campo="freeHours"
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
              className="campo"
            />
          )}
        />
        <Field
          label="Reembolso parcial hasta (horas antes)"
          error={attempted ? errors.partialHours : undefined}
          control={(attrs) => (
            <input
              {...attrs}
              data-campo="partialHours"
              type="number"
              min="0"
              step="1"
              value={d.partialRefundHours ?? ''}
              onChange={(e) => {
                const partialRefundHours = numberFromInput(e.target.value);
                setD((d) => ({ ...d, partialRefundHours }));
              }}
              className="campo"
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
              data-campo="partialPercent"
              type="number"
              min="1"
              max="99"
              step="1"
              value={d.partialRefundPercent ?? ''}
              onChange={(e) => {
                const partialRefundPercent = numberFromInput(e.target.value);
                setD((d) => ({ ...d, partialRefundPercent }));
              }}
              className="campo"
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
            data-campo="notes"
            rows={2}
            value={d.policyNotes}
            onChange={(e) => {
              const policyNotes = e.target.value;
              setD((d) => ({ ...d, policyNotes }));
            }}
            className="campo resize-none"
            placeholder="Ej.: Avisar restricciones alimentarias."
          />
        )}
      />
      <p data-testid="politica-texto">
        <span className="font-semibold">Lo que verá el viajero:</span> {previewText}
      </p>
    </div>
  );
}
