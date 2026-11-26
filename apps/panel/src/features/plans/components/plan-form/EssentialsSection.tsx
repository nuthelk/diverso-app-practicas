import type { Dispatch, SetStateAction } from 'react';
import Field from '@/shared/ui/Field';
import Select from '@/shared/ui/Select';
import { CATEGORIES, type CategoryValue, type PlanDraft } from '../../model/plan';
import { composeDuration, unitOptions, type DurationUnit } from '../../model/duration';
import { numberFromInput } from '../number-input';
import Section from './Section';

/** Título, destino, categoría, precio y duración (cantidad + unidad → `durationText`). `data-campo` deja que el resumen de errores lleve el foco al campo. */
export default function EssentialsSection({
  d,
  setD,
  durationAmount,
  setDurationAmount,
  durationUnit,
  setDurationUnit,
  priceError,
}: {
  d: PlanDraft;
  setD: Dispatch<SetStateAction<PlanDraft>>;
  durationAmount: number | null;
  setDurationAmount: Dispatch<SetStateAction<number | null>>;
  durationUnit: DurationUnit;
  setDurationUnit: Dispatch<SetStateAction<DurationUnit>>;
  /** Por qué el precio no sirve; solo se pasa tras intentar guardar. */
  priceError?: string;
}) {
  const unitChoices = unitOptions(durationAmount);

  /** Compone `durationText` con la cantidad y la unidad recién elegidas (no con las props, que aún no cambiaron). */
  function compose(amount: number | null, unit: DurationUnit) {
    const durationText = composeDuration(amount, unit);
    setD((d) => ({ ...d, durationText }));
  }

  return (
    <Section title="Lo esencial">
      <div className="space-y-3">
        <Field
          label="Título del plan *"
          control={(attrs) => (
            <input
              {...attrs}
              data-campo="title"
              required
              value={d.title}
              onChange={(e) => {
                const title = e.target.value;
                setD((d) => ({ ...d, title }));
              }}
              className="campo"
            />
          )}
        />
        <div className="grid gap-3 min-[640px]:grid-cols-4">
          <Field
            label="Destino *"
            control={(attrs) => (
              <input
                {...attrs}
                data-campo="destination"
                required
                value={d.destination}
                onChange={(e) => {
                  const destination = e.target.value;
                  setD((d) => ({ ...d, destination }));
                }}
                className="campo"
              />
            )}
          />
          <div>
            <span className="etiqueta-campo" aria-hidden="true">
              Categoría
            </span>
            <Select
              label="Categoría"
              options={CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
              value={d.category}
              onChange={(v) => setD((d) => ({ ...d, category: v as CategoryValue }))}
            />
          </div>
          <Field
            label="Precio final COP *"
            help="Es el precio final: lo que ve el viajero es lo que paga, sin cargos ocultos."
            error={priceError}
            control={(attrs) => (
              <input
                {...attrs}
                data-campo="price"
                type="number"
                min="1"
                required
                value={d.priceCop ?? ''}
                onChange={(e) => {
                  // Vacío queda en null: `priceError` lo rechaza al guardar.
                  const priceCop = numberFromInput(e.target.value) as number;
                  setD((d) => ({ ...d, priceCop }));
                }}
                className="campo cifra"
                placeholder="150000"
              />
            )}
          />
          <div role="group" aria-labelledby="duration-label">
            <span className="etiqueta-campo" id="duration-label">
              Duración *
            </span>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                required
                aria-label="Cantidad de la duración"
                value={durationAmount ?? ''}
                onChange={(e) => {
                  const amount = numberFromInput(e.target.value);
                  setDurationAmount(amount);
                  compose(amount, durationUnit);
                }}
                className="campo cifra w-20 shrink-0 text-center"
              />
              <Select
                className="flex-1"
                label="Unidad de la duración"
                options={unitChoices}
                value={durationUnit}
                onChange={(v) => {
                  const unit = v as DurationUnit;
                  setDurationUnit(unit);
                  compose(durationAmount, unit);
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
