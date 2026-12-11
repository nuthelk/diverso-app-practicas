import { useId } from 'react';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Field from '@/shared/ui/Field';
import { plural, shortDate, todayISO } from '@/shared/lib/format';
import type { Plan } from '../model/plan';
import { bulkHeadline, bulkSkippedText, WEEKDAYS } from '../model/plan-dates';
import { useBulkDates } from '../hooks/useBulkDates';
import SpotsStepper from './SpotsStepper';

/**
 * «Agregar varias fechas»: se eligen los días de la semana (L M M J V S D), «Desde», «Hasta» y el cupo de cada salida;
 * la vista previa dice cuántas se agregarán, las lista y avisa cuáles se omiten porque el plan ya las tiene. Se
 * agregan todas en una sola petición.
 */
export default function BulkDatesPanel({
  id,
  plan,
  initialSpots,
  onClose,
}: {
  id: string;
  plan: Plan;
  /** El cupo con que arranca (el de «Agregar una salida»). */
  initialSpots: number | null;
  /** Se agregaron: quien lo usa cierra y recarga (como al agregar una). */
  onClose: () => void;
}) {
  const bulk = useBulkDates(plan, onClose, initialSpots);
  const uid = useId();
  const titleId = `${uid}-title`;
  const { dates, problem } = bulk.preview;
  const skippedText = bulkSkippedText(bulk.preview.skipped);
  const today = todayISO();

  return (
    <section id={id} aria-labelledby={titleId} className="-mx-5 flex flex-col gap-4 border-b border-line bg-sunken px-5 py-4">
      <h3 id={titleId} className="text-lead">
        Agregar varias fechas
      </h3>

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <fieldset className="min-w-0">
          <legend className="field-label">Repetir los</legend>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((w) => (
              <button
                key={w.day}
                type="button"
                className="chip size-11 justify-center p-0 text-body"
                aria-label={w.name}
                aria-pressed={bulk.weekdays.includes(w.day)}
                onClick={() => bulk.toggleWeekday(w.day)}
              >
                {w.short}
              </button>
            ))}
          </div>
        </fieldset>
        <Field
          label="Desde"
          className="w-44"
          control={(attrs) => (
            <input
              {...attrs}
              type="date"
              min={today}
              value={bulk.from}
              onChange={(e) => bulk.setFrom(e.target.value)}
              className="field figure"
            />
          )}
        />
        <Field
          label="Hasta"
          className="w-44"
          control={(attrs) => (
            <input
              {...attrs}
              type="date"
              min={bulk.from && bulk.from > today ? bulk.from : today}
              value={bulk.to}
              onChange={(e) => bulk.setTo(e.target.value)}
              className="field figure"
            />
          )}
        />
        <SpotsStepper
          label="Cupo por salida"
          value={bulk.spots}
          onChange={bulk.setSpots}
          decrementLabel="Quitar un cupo por salida"
          incrementLabel="Sumar un cupo por salida"
        />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-72 flex-col gap-2">
          {/* Solo el resumen se anuncia al cambiar; la lista de fechas se lee al recorrerla. */}
          <div aria-live="polite">
            {problem ? (
              <p className="text-ink-2">{problem}</p>
            ) : (
              <p className="font-bold text-ink">
                {bulkHeadline(dates.length, bulk.spots ?? 0)}{' '}
                <span className="font-normal text-ink-2">Si alguna fecha ya existe, se omite.</span>
              </p>
            )}
            {skippedText && <p className="text-detail text-ink-2">{skippedText}</p>}
          </div>
          {dates.length > 0 && (
            <ul aria-label="Fechas que se agregarán" className="flex flex-wrap gap-1.5">
              {dates.map((d) => (
                <li key={d} className="pill figure h-7 border border-line bg-surface px-2.5 text-ink-2">
                  {shortDate(d)}
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          type="button"
          className="btn btn-primary whitespace-nowrap"
          disabled={problem != null || bulk.saving}
          onClick={() => void bulk.submit()}
        >
          {bulk.saving
            ? 'Agregando…'
            : dates.length > 0
              ? `Agregar ${dates.length} ${plural(dates.length, 'salida', 'salidas')}`
              : 'Agregar salidas'}
        </button>
      </div>

      {bulk.error && <ErrorAlert>{bulk.error}</ErrorAlert>}
    </section>
  );
}
