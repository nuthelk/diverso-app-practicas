import { useId, useRef, type Dispatch, type SetStateAction } from 'react';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Select from '@/shared/ui/Select';
import TimeField from '@/shared/ui/TimeField';
import type { PlanDraft } from '../../model/plan';
import {
  addStep,
  addStepOnDay,
  dayOptions,
  groupByDay,
  isSorted,
  newStepKey,
  normalizeTime,
  sortSteps,
  stepError,
  stepFieldId,
  stepWarnings,
  withTime,
  type ItineraryStep,
} from '../../model/itinerary';
import Section from './Section';

/** Los controles de una fila; el foco vuelve al mismo control del mismo paso cuando el itinerario se reordena. */
type RowControl = 'day' | 'time' | 'activity' | 'remove';

/**
 * Los pasos del itinerario, siempre en orden cronológico: se reordenan al terminar de editar una hora (al elegir los
 * minutos en la lista o al salir del campo, no mientras se escribe), al cambiar el día y al agregar un paso; el foco
 * sigue en el paso que se editaba.
 * Con más de un día (`dayCount`), cada paso elige su día y se agrupan bajo «Día 1», «Día 2»…: cada día del plan tiene
 * su grupo (aunque esté vacío) con su «Paso en el día N». Con un solo día, «Agregar paso» va al final.
 */
export default function ItinerarySection({
  d,
  setD,
  dayCount,
  attempted,
}: {
  d: PlanDraft;
  setD: Dispatch<SetStateAction<PlanDraft>>;
  /** Días del plan según su duración (1 si es de horas). */
  dayCount: number;
  /** Ya se intentó guardar: se muestran los pasos incompletos. */
  attempted: boolean;
}) {
  const uid = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const afterRender = useAfterRender();

  const steps = d.itinerary;
  // Agrupa si el plan tiene varios días o si quedó un paso en un día que el plan ya no tiene (hay que verlo).
  const byDay = dayCount > 1 || steps.some((s) => s.day > 1);
  const groups = byDay
    ? groupByDay(steps, dayCount)
    : [{ day: 1, steps: steps.map((step, i) => ({ step, position: i + 1 })) }];

  /** Tras dibujar, enfoca el control del paso (la fila pudo moverse o volver a crearse en otro grupo). */
  function focusControl(key: string, control: RowControl) {
    afterRender(() => {
      const host = listRef.current?.querySelector<HTMLElement>(`[data-step-key="${key}"] [data-step-control="${control}"]`);
      const target = host?.matches('input, button') ? host : host?.querySelector<HTMLElement>('button');
      if (target && document.activeElement !== target) target.focus();
    });
  }

  function update(key: string, change: (s: ItineraryStep) => ItineraryStep, reorder = false) {
    setD((d) => {
      const itinerary = d.itinerary.map((s) => (s.key === key ? change(s) : s));
      return { ...d, itinerary: reorder ? sortSteps(itinerary) : itinerary };
    });
  }

  /**
   * Terminó de editar una hora: ordena. React mueve las filas dentro del mismo `focusout`, antes de que el foco llegue
   * a su destino, así que normalmente no se pierde; si igual llegó antes y la fila se movió, se lo devuelve al control
   * al que iba (`next`; al elegir en la lista, el propio campo de la hora).
   *
   * Se ordena sobre el estado más reciente (no sobre `steps` de este dibujo): al elegir los minutos, la hora nueva y
   * este aviso llegan en el mismo evento.
   */
  function commitOrder(next: EventTarget | null) {
    setD((d) => (isSorted(d.itinerary) ? d : { ...d, itinerary: sortSteps(d.itinerary) }));
    if (!(next instanceof HTMLElement) || !listRef.current?.contains(next)) return;
    const key = next.closest<HTMLElement>('[data-step-key]')?.dataset.stepKey;
    const control = next.closest<HTMLElement>('[data-step-control]')?.dataset.stepControl as RowControl | undefined;
    if (key && control) focusControl(key, control);
  }

  /** Agrega un paso (en `day`, o con un solo día en el último usado) y le pasa el foco a su hora. */
  function add(day?: number) {
    const key = newStepKey();
    setD((d) => ({
      ...d,
      itinerary: day === undefined ? addStep(d.itinerary, dayCount, key).steps : addStepOnDay(d.itinerary, day, key),
    }));
    focusControl(key, 'time');
  }

  /** La fila desaparece: el foco pasa al botón de agregar de su día (o al primero, si ese día ya no se muestra). */
  function remove(key: string, day: number) {
    setD((d) => ({ ...d, itinerary: d.itinerary.filter((s) => s.key !== key) }));
    afterRender(() => {
      const buttons = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[data-add-step-day]') ?? []);
      (buttons.find((b) => b.dataset.addStepDay === String(day)) ?? buttons[0])?.focus();
    });
  }

  return (
    <Section section="itinerary" description="Las paradas del día, en orden y con su hora.">
      <p className="mb-3 text-detail text-ink-2">
        Cada paso con su hora (24 h). Se ordenan solos por {byDay ? 'día y hora' : 'hora'}.
      </p>
      <div ref={listRef} className="space-y-4">
        {groups.map((group) => {
          const headingId = `${uid}-day-${group.day}`;
          const rows = (
            <div className="space-y-2">
              {group.steps.map(({ step, position }) => (
                <StepRow
                  key={step.key}
                  step={step}
                  position={position}
                  dayCount={dayCount}
                  showDay={byDay}
                  attempted={attempted}
                  onDay={(day) => {
                    update(step.key, (s) => ({ ...s, day }), true);
                    focusControl(step.key, 'day');
                  }}
                  onTime={(time) => update(step.key, (s) => withTime(s, time))}
                  onTimeCommit={commitOrder}
                  onActivity={(activity) => update(step.key, (s) => ({ ...s, activity }))}
                  onRemove={() => remove(step.key, step.day)}
                />
              ))}
            </div>
          );
          return byDay ? (
            <div key={group.day} role="group" aria-labelledby={headingId}>
              <h3 id={headingId} className="field-label">
                Día {group.day}
              </h3>
              {rows}
              {/* Un día que el plan ya no tiene no ofrece agregar: sus pasos solo se pueden mover o quitar. */}
              {group.day <= dayCount && (
                <button
                  type="button"
                  data-add-step-day={group.day}
                  className={`btn btn-text -ml-3 text-primary ${group.steps.length > 0 ? 'mt-1' : ''}`}
                  aria-label={`Agregar paso en el día ${group.day}`}
                  onClick={() => add(group.day)}
                >
                  <Icon path={ICONS.plus} className="size-4" />
                  Paso en el día {group.day}
                </button>
              )}
            </div>
          ) : (
            <div key="all">{rows}</div>
          );
        })}
        {!byDay && (
          <button type="button" data-add-step-day={1} className="btn btn-text -ml-3 text-primary" onClick={() => add()}>
            <Icon path={ICONS.plus} className="size-4" />
            Agregar paso
          </button>
        )}
      </div>
    </Section>
  );
}

function StepRow({
  step,
  position,
  dayCount,
  showDay,
  attempted,
  onDay,
  onTime,
  onTimeCommit,
  onActivity,
  onRemove,
}: {
  step: ItineraryStep;
  /** Número del paso en todo el itinerario (nombra los controles: «Hora del paso 3»). */
  position: number;
  dayCount: number;
  showDay: boolean;
  attempted: boolean;
  onDay: (day: number) => void;
  onTime: (time: string) => void;
  /** Terminó de editar la hora (`next`: a dónde va el foco). */
  onTimeCommit: (next: EventTarget | null) => void;
  onActivity: (activity: string) => void;
  onRemove: () => void;
}) {
  const uid = useId();
  const warnings = stepWarnings(step, dayCount);
  const error = attempted ? stepError(step, position) : null;
  const timeInvalid = step.unreadableTime !== undefined || (attempted && normalizeTime(step.time) === null);
  const activityInvalid = attempted && step.activity.trim() === '';
  const messageIds = [...warnings.map((_, i) => `${uid}-warning-${i}`), ...(error ? [`${uid}-error`] : [])];
  const describedBy = messageIds.join(' ') || undefined;

  return (
    <div data-step-key={step.key} className="space-y-1.5">
      {/* Arriba (no centrados): si la hora está mal escrita, su aviso crece debajo del campo sin mover a los demás. */}
      <div className="flex flex-wrap items-start gap-2 min-[640px]:flex-nowrap">
        {showDay && (
          <div data-step-control="day" className="w-28 shrink-0">
            <Select
              label={`Día del paso ${position}`}
              options={dayOptions(step, dayCount).map((n) => ({ value: String(n), label: `Día ${n}` }))}
              value={String(step.day)}
              onChange={(v) => onDay(Number(v))}
            />
          </div>
        )}
        {/* `data-step-control` y `data-field` van al <input>: ahí vuelve el foco al reordenar y desde el resumen. */}
        <TimeField
          data-step-control="time"
          data-field={stepFieldId(step.key, 'time')}
          value={step.time}
          onChange={onTime}
          onCommit={onTimeCommit}
          className="w-32 shrink-0"
          aria-label={`Hora del paso ${position}`}
          aria-invalid={timeInvalid ? 'true' : undefined}
          aria-describedby={describedBy}
        />
        <input
          data-step-control="activity"
          data-field={stepFieldId(step.key, 'activity')}
          value={step.activity}
          onChange={(e) => onActivity(e.target.value)}
          className="field min-w-0 flex-1 basis-48"
          placeholder="Actividad"
          aria-label={`Actividad del paso ${position}`}
          aria-invalid={activityInvalid ? 'true' : undefined}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          data-step-control="remove"
          className="grid size-11 shrink-0 place-items-center rounded-pill text-ink-2 transition-colors hover:bg-bad-soft hover:text-bad"
          aria-label={`Quitar paso ${position}`}
          onClick={onRemove}
        >
          <Icon path={ICONS.trash} className="size-4" />
        </button>
      </div>
      {warnings.map((w, i) => (
        <ErrorAlert key={w} id={`${uid}-warning-${i}`} className="text-detail">
          {w}
        </ErrorAlert>
      ))}
      {error && (
        <ErrorAlert id={`${uid}-error`} className="text-detail">
          {error.message}
        </ErrorAlert>
      )}
    </div>
  );
}
