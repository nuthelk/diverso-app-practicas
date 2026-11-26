import { useId, useRef, useState, type KeyboardEvent } from 'react';
import Chips from '@/shared/ui/Chips';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { bogotaDate } from '@/features/plans/model/plan';
import { pickDay, calendarStatus, calendarMonth, moveFocus, type DailyActivity, type Level } from '../model/calendar';
import { monthStart, addMonths } from '../model/dates';
import {
  isInitialPeriod,
  PRESETS,
  weekPeriod,
  initialPeriod,
  presetPeriod,
  type Period,
  type Preset,
} from '../model/period';

const WEEKDAYS = [
  ['L', 'lunes'],
  ['M', 'martes'],
  ['M', 'miércoles'],
  ['J', 'jueves'],
  ['V', 'viernes'],
  ['S', 'sábado'],
  ['D', 'domingo'],
];
/** Cada nivel pinta su insignia: el relleno crece con los viajeros. */
const LEVELS: Record<Level, string> = {
  0: 'border-contorno text-tinta-2',
  1: 'border-helecho text-tinta',
  2: 'border-helecho bg-helecho/30 text-tinta',
  3: 'border-helecho bg-helecho text-sobre-helecho',
};
const ROW = 'grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-0.5 sm:grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]';
const LEGEND = [
  [1, '1–9'],
  [2, '10–19'],
  [3, '20 o más'],
] as const;

const numberClass = (d: { today: boolean; edge: boolean; inMonth: boolean }) =>
  d.today ? 'bg-heliconia font-bold text-sobre-heliconia' : d.edge ? 'font-semibold text-sobre-bosque' : d.inMonth ? 'font-semibold' : 'text-tinta-3';

/**
 * El calendario del filtro de fecha: un mes en cuadrícula con los viajeros de cada día (3 niveles) y el total de cada
 * semana, para ver dónde hay actividad. Elige un atajo, un día, una semana o un rango; quien lo muestra recibe el período
 * y lo cierra. Teclado: flechas por días y semanas, Inicio/Fin al lunes/domingo, Re Pág/Av Pág por meses.
 */
export default function ActivityCalendar({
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
  // Al abrir, el mes y el día con foco son los del período; después se mueven con los botones y el teclado.
  const [view, setView] = useState(() => monthStart(period.from));
  const [focus, setFocus] = useState(() => period.from);
  const [rangeMode, setRangeMode] = useState(false);
  const [anchor, setAnchor] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const afterRender = useAfterRender();

  const month = calendarMonth(activity, view, today, anchor ? { from: anchor, to: anchor } : period);
  const status = calendarStatus({ rangeMode, anchor, period, activity, today });
  const unfiltered = isInitialPeriod(period);
  const todayNumber = Number(bogotaDate(today).slice(8));

  function select(day: string) {
    setFocus(day);
    const r = pickDay(rangeMode, anchor, day);
    setAnchor(r.anchor);
    if (r.period) {
      setRangeMode(false);
      onSelect(r.period);
    }
  }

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
    afterRender(() => grid.current?.querySelector<HTMLElement>(`[data-dia="${target}"]`)?.focus());
  }

  function clear() {
    if (!unfiltered) onSelect(initialPeriod(today));
  }

  return (
    <>
      <Chips
        label="Períodos rápidos"
        options={PRESETS.map((p) => ({ value: p.kind, label: p.text }))}
        value={period.kind}
        onChange={(kind) => onSelect(presetPeriod(kind as Preset, today))}
      />

      <div className="mt-4 mb-2 flex items-center justify-between gap-2">
        <button type="button" className="boton-icono" aria-label="Mes anterior" onClick={() => changeMonth(-1)}>
          <Icon path={ICONS.chevron} className="size-5 rotate-90" />
        </button>
        <h3 id={`${uid}-month`} className="text-center text-destacado" aria-live="polite">
          {month.title}
        </h3>
        <button type="button" className="boton-icono" aria-label="Mes siguiente" onClick={() => changeMonth(1)}>
          <Icon path={ICONS.chevron} className="size-5 -rotate-90" />
        </button>
      </div>

      <div role="grid" aria-labelledby={`${uid}-month`} className="grid gap-0.5" ref={grid}>
        <div role="row" className={ROW}>
          <span role="columnheader" className="px-0.5 py-0.5 text-center text-nota font-bold text-tinta-2">
            Semana
          </span>
          {WEEKDAYS.map(([initial, name]) => (
            <span key={name} role="columnheader" aria-label={name} className="px-0.5 py-0.5 text-center text-nota font-bold text-tinta-2">
              {initial}
            </span>
          ))}
        </div>

        {month.weeks.map((s) => (
          <div key={s.monday} role="row" className={ROW}>
            <div role="rowheader">
              <button
                type="button"
                data-semana={s.monday}
                aria-pressed={s.selected}
                aria-label={s.label}
                className={`flex min-h-14 w-full flex-col items-center justify-center rounded-campo border p-0.5 hover:border-contorno ${
                  s.selected
                    ? 'border-bosque bg-bosque text-sobre-bosque'
                    : s.departures > 0
                      ? 'border-linea bg-niebla-2 text-tinta'
                      : 'border-transparent text-tinta'
                }`}
                onClick={() => onSelect(weekPeriod(s.monday))}
              >
                {s.departures > 0 ? (
                  <>
                    <b className="cifra text-cuerpo leading-tight" data-total="">
                      {s.travelers}
                    </b>{' '}
                    <small className={`text-nota ${s.selected ? 'text-sobre-bosque-2' : 'text-tinta-2'}`}>viaj.</small>
                  </>
                ) : (
                  <b className="font-normal text-tinta-3" aria-hidden="true">
                    —
                  </b>
                )}
              </button>
            </div>
            {s.days.map((d) => (
              <div key={d.date} role="gridcell">
                <button
                  type="button"
                  data-dia={d.date}
                  data-autofocus={d.date === focus ? '' : undefined}
                  data-extremo={d.edge ? '' : undefined}
                  aria-pressed={d.selected}
                  aria-label={d.label}
                  tabIndex={d.date === focus ? 0 : -1}
                  className={`flex min-h-14 w-full flex-col items-center justify-start gap-0.5 rounded-campo border py-0.5 outline-offset-1 hover:border-contorno ${
                    d.edge
                      ? 'border-bosque bg-bosque text-sobre-bosque'
                      : d.selected
                        ? 'border-contorno bg-helecho/15 text-tinta'
                        : 'border-transparent text-tinta hover:bg-niebla-2'
                  }`}
                  onClick={() => select(d.date)}
                  onKeyDown={(e) => handleKeyDown(e, d.date)}
                >
                  <span className={`cifra grid h-6 min-w-6 place-items-center rounded-full text-detalle leading-none ${numberClass(d)}`}>{d.dayNumber}</span>
                  {d.departures > 0 && (
                    <>
                      {' '}
                      <span
                        data-viajeros=""
                        data-nivel={d.level}
                        className={`cifra inline-grid h-5 min-w-7 place-items-center rounded-full border-2 px-1.5 text-nota leading-none font-bold ${
                          d.edge ? 'border-sobre-bosque bg-sobre-bosque text-bosque' : LEVELS[d.level]
                        }`}
                      >
                        {d.travelers}
                      </span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="mt-3 grid gap-1.5 text-detalle text-tinta-2" data-leyenda="">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span>Viajeros por día:</span>
          {LEGEND.map(([level, range]) => (
            <span
              key={level}
              className={`cifra inline-grid h-5 min-w-7 place-items-center rounded-full border-2 px-1.5 text-nota leading-none font-bold ${LEVELS[level]}`}
            >
              {range}
            </span>
          ))}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="cifra grid size-6 place-items-center rounded-full bg-heliconia text-nota font-bold text-sobre-heliconia" aria-hidden="true">
            {todayNumber}
          </span>
          <span>Hoy</span>
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
          <span className="inline-block h-4 w-6 rounded-hoja-chica border border-linea bg-niebla-2" aria-hidden="true"></span>
          <span>Semana con salidas: total de viajeros</span>
        </p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="chip"
          aria-pressed={rangeMode}
          onClick={() => {
            setRangeMode(!rangeMode);
            setAnchor(null);
          }}
        >
          <Icon path={ICONS.calendar} className="size-4" />
          Elegir un rango de días
        </button>
        <button
          type="button"
          className="btn btn-texto"
          aria-disabled={unfiltered ? 'true' : undefined}
          title={unfiltered ? 'No hay un filtro de fecha activo' : undefined}
          onClick={clear}
        >
          Quitar filtro
        </button>
      </div>

      <p className="mt-3 min-h-11 border-t border-linea pt-3 text-detalle text-tinta-2" role="status" data-estado="">
        {status.title && (
          <>
            <b className="block text-tinta">{status.title}</b>{' '}
          </>
        )}
        {status.text}
      </p>
    </>
  );
}
