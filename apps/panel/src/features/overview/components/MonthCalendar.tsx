import { useId, useRef, useState, type KeyboardEvent } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { calendarMonth, moveFocus, WEEKDAYS, type DailyActivity, type MonthDay } from '../model/calendar';
import { addMonths, monthStart } from '../model/dates';
import { dayPeriod, type Period } from '../model/period';

/** Cómo se pinta cada día: hoy con el contorno, los extremos del período elegido rellenos y lo que hay entre ellos hundido. */
function dayClass(d: MonthDay, picked: boolean) {
  if (picked && d.edge) return 'bg-primary font-bold text-on-primary';
  if (picked && d.selected) return 'bg-sunken text-ink';
  return `text-ink hover:bg-hover ${d.today ? 'font-bold ring-2 ring-ink ring-inset' : ''}`;
}

/**
 * «Calendario de actividad»: el mes con los días que tienen salidas marcados con un punto y hoy con el contorno. Se
 * navega por meses y elegir un día filtra el Resumen a ese día (para una semana o un rango está «Personalizado», en la
 * cabecera). Con el teclado, las flechas mueven el foco por días y semanas y Re Pág / Av Pág por meses.
 */
export default function MonthCalendar({
  period,
  activity,
  today,
  onSelect,
}: {
  period: Period;
  activity: DailyActivity;
  today: Date;
  onSelect: (period: Period) => void;
}) {
  const uid = useId();
  // El mes y el día con foco arrancan en los del período y vuelven a ellos si el período cambia; en medio se mueven con
  // los botones y el teclado.
  const [view, setView] = useState(() => monthStart(period.from));
  const [focus, setFocus] = useState(() => period.from);
  const [shownFrom, setShownFrom] = useState(period.from);
  if (shownFrom !== period.from) {
    setShownFrom(period.from);
    setView(monthStart(period.from));
    setFocus(period.from);
  }
  const grid = useRef<HTMLDivElement>(null);
  const afterRender = useAfterRender();

  const month = calendarMonth(activity, view, today, period);
  // Los atajos cubren días y días: marcarlos todos no dice nada. Solo se marca lo que se eligió a mano.
  const picked = period.kind === 'day' || period.kind === 'week' || period.kind === 'range';

  function changeMonth(months: number) {
    const next = monthStart(addMonths(view, months));
    setView(next);
    setFocus(next);
  }

  function handleKeyDown(e: KeyboardEvent, day: string) {
    const target = moveFocus(day, e.key);
    if (!target) return;
    e.preventDefault();
    setFocus(target);
    setView(monthStart(target));
    // El día se enfoca ya dibujado (puede ser de otro mes, que recién aparece).
    afterRender(() => grid.current?.querySelector<HTMLElement>(`[data-day="${target}"]`)?.focus());
  }

  return (
    <section className="card overflow-hidden" aria-labelledby={`${uid}-month`} data-month-calendar="">
      <div className="flex items-center justify-between gap-2 px-4.5 pt-3.5 pb-1.5">
        <h2 id={`${uid}-month`} className="font-sans text-body font-semibold" aria-live="polite">
          {month.title}
        </h2>
        <div className="flex gap-0.5">
          <button type="button" className="icon-button size-8 border-transparent bg-transparent" aria-label="Mes anterior" onClick={() => changeMonth(-1)}>
            <Icon path={ICONS['chevron-left']} className="size-4" />
          </button>
          <button type="button" className="icon-button size-8 border-transparent bg-transparent" aria-label="Mes siguiente" onClick={() => changeMonth(1)}>
            <Icon path={ICONS['chevron-right']} className="size-4" />
          </button>
        </div>
      </div>

      <div className="px-4.5 pb-4">
        <div role="grid" aria-labelledby={`${uid}-month`} className="grid gap-0.5 text-center" ref={grid}>
          <div role="row" className="grid grid-cols-7 gap-0.5">
            {WEEKDAYS.map(([initial, name]) => (
              <span key={name} role="columnheader" aria-label={name} className="py-1 text-note font-semibold text-ink-3">
                {initial}
              </span>
            ))}
          </div>
          {month.weeks.map((w) => (
            <div key={w.monday} role="row" className="grid grid-cols-7 gap-0.5">
              {w.days.map((d) =>
                d.inMonth ? (
                  <div key={d.date} role="gridcell">
                    <button
                      type="button"
                      data-day={d.date}
                      data-has-departures={d.departures > 0 ? '' : undefined}
                      aria-pressed={picked ? d.selected : undefined}
                      aria-label={d.label}
                      tabIndex={d.date === focus ? 0 : -1}
                      className={`figure relative grid h-8 w-full place-items-center rounded-soft text-detail ${dayClass(d, picked)}`}
                      onClick={() => {
                        setFocus(d.date);
                        onSelect(dayPeriod(d.date));
                      }}
                      onKeyDown={(e) => handleKeyDown(e, d.date)}
                    >
                      {d.dayNumber}
                      {d.departures > 0 && (
                        <i
                          className={`absolute bottom-1 size-1 rounded-full ${picked && d.edge ? 'bg-on-primary' : 'bg-accent'}`}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </div>
                ) : (
                  <div key={d.date} role="gridcell" aria-hidden="true" className="h-8" />
                ),
              )}
            </div>
          ))}
        </div>
        <p className="mt-2.5 flex items-center gap-1.5 text-note text-ink-3">
          <i className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
          Días con salidas
        </p>
      </div>
    </section>
  );
}
