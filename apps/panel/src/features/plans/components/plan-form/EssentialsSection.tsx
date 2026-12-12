import { useId, type Dispatch, type SetStateAction } from 'react';
import Field from '@/shared/ui/Field';
import Select from '@/shared/ui/Select';
import TimeField from '@/shared/ui/TimeField';
import { CATEGORIES, type PlanDraft } from '../../model/plan';
import { composeDuration, unitOptions, type DurationUnit } from '../../model/duration';
import { numberFromInput } from '../number-input';
import Section from './Section';

/**
 * Título, destino, categoría, precio, duración (cantidad + unidad → `durationText`) y hora de salida. En una
 * columna ancha van en una cuadrícula de 12: título y destino, la fila de categorías, y precio, duración y hora.
 * `data-field` deja que el resumen de errores lleve el foco al campo.
 */
export default function EssentialsSection({
  d,
  setD,
  durationAmount,
  setDurationAmount,
  durationUnit,
  setDurationUnit,
  priceError,
  departureTimeError,
}: {
  d: PlanDraft;
  setD: Dispatch<SetStateAction<PlanDraft>>;
  durationAmount: number | null;
  setDurationAmount: Dispatch<SetStateAction<number | null>>;
  durationUnit: DurationUnit;
  setDurationUnit: Dispatch<SetStateAction<DurationUnit>>;
  /** Por qué el precio no sirve; solo se pasa tras intentar guardar. */
  priceError?: string;
  /** Por qué la hora de salida no sirve; solo se pasa tras intentar guardar. */
  departureTimeError?: string;
}) {
  const uid = useId();
  const unitChoices = unitOptions(durationAmount);

  /** Compone `durationText` con la cantidad y la unidad recién elegidas (no con las props, que aún no cambiaron). */
  function compose(amount: number | null, unit: DurationUnit) {
    const durationText = composeDuration(amount, unit);
    setD((d) => ({ ...d, durationText }));
  }

  return (
    <Section section="essentials" description="Lo básico que ve el viajero en la lista de planes.">
      {/* Arriba (no estiradas): la ayuda del precio crece debajo de su campo sin mover a los vecinos. */}
      <div className="grid items-start gap-4 @xl:grid-cols-12">
        <Field
          className="@xl:col-span-8"
          label="Título del plan *"
          control={(attrs) => (
            <input
              {...attrs}
              data-field="title"
              required
              value={d.title}
              onChange={(e) => {
                const title = e.target.value;
                setD((d) => ({ ...d, title }));
              }}
              className="field"
            />
          )}
        />
        <Field
          className="@xl:col-span-4"
          label="Destino *"
          control={(attrs) => (
            <input
              {...attrs}
              data-field="destination"
              required
              value={d.destination}
              onChange={(e) => {
                const destination = e.target.value;
                setD((d) => ({ ...d, destination }));
              }}
              className="field"
            />
          )}
        />
        {/*
          Radios nativos con forma de chip: el navegador ya da el grupo, las flechas para cambiar de opción y una sola
          parada del Tab. El radio va oculto dentro de su chip; el chip muestra el elegido y el foco (app.css).
        */}
        <fieldset className="min-w-0 @xl:col-span-12">
          <legend className="field-label">Categoría</legend>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <label key={c.value} className="chip relative">
                <input
                  type="radio"
                  name={`${uid}-category`}
                  value={c.value}
                  checked={d.category === c.value}
                  onChange={() => setD((d) => ({ ...d, category: c.value }))}
                  className="sr-only"
                />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field
          className="@xl:col-span-4"
          label="Precio final COP *"
          help="Es el precio final: lo que ve el viajero es lo que paga, sin cargos ocultos."
          error={priceError}
          control={(attrs) => (
            <input
              {...attrs}
              data-field="price"
              type="number"
              min="1"
              required
              value={d.priceCop ?? ''}
              onChange={(e) => {
                // Vacío queda en null: `priceError` lo rechaza al guardar.
                const priceCop = numberFromInput(e.target.value) as number;
                setD((d) => ({ ...d, priceCop }));
              }}
              className="field figure"
              placeholder="150000"
            />
          )}
        />
        <div role="group" aria-labelledby={`${uid}-duration`} className="@xl:col-span-4">
          <span className="field-label" id={`${uid}-duration`}>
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
              className="field figure w-20 shrink-0 text-center"
            />
            <Select
              className="min-w-0 flex-1"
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
        <Field
          className="@xl:col-span-4"
          label="Hora de salida *"
          help="Hora de Colombia."
          error={departureTimeError}
          control={(attrs) => (
            <TimeField
              {...attrs}
              data-field="departureTime"
              required
              value={d.departureTime}
              onChange={(departureTime) => setD((d) => ({ ...d, departureTime }))}
            />
          )}
        />
      </div>
    </Section>
  );
}
