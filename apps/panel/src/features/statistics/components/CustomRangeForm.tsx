import { useEffect, useRef, useState, type FormEvent } from 'react';
import Field from '@/shared/ui/Field';
import { customRangeIssue, type DateRange } from '../model/period';

/** Lo que va al lado de un campo de fecha baja lo que mide su etiqueta (`.field-label`) y queda a la altura del campo. */
const BESIDE_FIELD = 'sm:mt-[calc(var(--text-detail)*var(--text-detail--line-height)+6px)]';

/**
 * «Personalizado»: «Desde» y «Hasta» (fechas del viaje) con el período que se ve. Se aplica con «Ver estadísticas»;
 * si falta una fecha, están al revés o pasan de dos años, lo dice junto al campo y no consulta. Al abrir, el foco va a
 * «Desde».
 */
export default function CustomRangeForm({ initial, onApply }: { initial: DateRange; onApply: (range: DateRange) => void }) {
  const [range, setRange] = useState<DateRange>({ from: initial.from, to: initial.to });
  const [issue, setIssue] = useState<ReturnType<typeof customRangeIssue>>(null);
  const fromInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fromInput.current?.focus();
  }, []);

  function change(next: DateRange) {
    setRange(next);
    setIssue(null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const problem = customRangeIssue(range);
    setIssue(problem);
    if (!problem) onApply(range);
  }

  return (
    <form className="card mt-4 p-4" onSubmit={submit} noValidate>
      <fieldset>
        {/* Acotan por la fecha del viaje, como el resto de la página. */}
        <legend className="section-label mb-2">Rango personalizado · fecha del viaje</legend>
        <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
          <Field
            label="Desde"
            className="w-full sm:w-48"
            error={issue?.field === 'from' ? issue.message : undefined}
            control={(attrs) => (
              <input
                {...attrs}
                ref={fromInput}
                type="date"
                className="field"
                value={range.from}
                max={range.to || undefined}
                onChange={(e) => change({ ...range, from: e.target.value })}
              />
            )}
          />
          <Field
            label="Hasta"
            className="w-full sm:w-48"
            error={issue?.field === 'to' ? issue.message : undefined}
            control={(attrs) => (
              <input
                {...attrs}
                type="date"
                className="field"
                value={range.to}
                min={range.from || undefined}
                onChange={(e) => change({ ...range, to: e.target.value })}
              />
            )}
          />
          <button type="submit" className={`btn btn-primary ${BESIDE_FIELD}`}>
            Ver estadísticas
          </button>
        </div>
      </fieldset>
    </form>
  );
}
