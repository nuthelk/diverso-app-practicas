import { Fragment, useRef, useState } from 'react';
import Chips from '@/shared/ui/Chips';
import Icon from '@/shared/ui/Icon';
import Meter from '@/shared/ui/Meter';
import StatusPill from '@/shared/ui/StatusPill';
import { ICONS } from '@/shared/ui/icons';
import { plural } from '@/shared/lib/format';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { dayAbbr, longDay } from '../model/dates';
import { isInitialPeriod, periodTitle, periodPhrase, type Period } from '../model/period';
import {
  countsByFilter,
  filterDepartures,
  initialFilter,
  DEPARTURES_PER_PAGE,
  showingText,
  type DeparturesFilter,
  type Departure,
} from '../model/departures';
import type { DepartureAttendees } from '../hooks/useAttendees';
import Attendees from './Attendees';

/**
 * «Salidas»: las del período como una lista (fecha, plan, hora y lugar, cupos con su barra), con el filtro «Qué salidas
 * ver» y, en cada fila, «Ver quiénes van» y el enlace a la salida. Quien la usa la vuelve a montar al cambiar de período
 * (`key`): el filtro, las filas visibles y la fila abierta arrancan de nuevo.
 *
 * Es presentacional: no pide «Quiénes van» por su cuenta, recibe `attendees` y pide con
 * `onLoadAttendees` (el estado y las peticiones viven en `useAttendees`, que usa la página).
 */
export default function PeriodDepartures({
  departures,
  period,
  onClearFilter,
  attendees,
  onLoadAttendees,
}: {
  /** Todas las de ese período, sin filtrar. */
  departures: Departure[];
  period: Period;
  onClearFilter: () => void;
  /** «Quiénes van» de cada salida ya pedida, por id de la salida. */
  attendees: Record<string, DepartureAttendees>;
  /** Pide (o vuelve a pedir) «Quiénes van» de una salida. */
  onLoadAttendees: (id: string) => void;
}) {
  const [filter, setFilter] = useState<DeparturesFilter>(() => initialFilter(departures));
  const [limit, setLimit] = useState(DEPARTURES_PER_PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const afterRender = useAfterRender();

  const counts = countsByFilter(departures);
  const list = filterDepartures(departures, filter);
  const visible = list.slice(0, limit);

  function toggle(id: string) {
    if (open === id) {
      setOpen(null);
      return;
    }
    setOpen(id);
    onLoadAttendees(id);
  }

  function selectFilter(next: string, focus = false) {
    setFilter(next as DeparturesFilter);
    setLimit(DEPARTURES_PER_PAGE);
    setOpen(null);
    if (!focus) return;
    afterRender(() => root.current?.querySelector<HTMLElement>('[aria-label="Qué salidas ver"] [aria-pressed="true"]')?.focus());
  }

  function showMore() {
    const first = limit;
    setLimit(limit + DEPARTURES_PER_PAGE);
    afterRender(() => root.current?.querySelectorAll<HTMLElement>('[data-plan-btn]')[first]?.focus());
  }

  return (
    <section className="card overflow-hidden" aria-labelledby="h-departures" ref={root}>
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4.5 py-3">
        <h2 id="h-departures" className="flex items-center gap-2 font-sans text-body font-semibold">
          Salidas{' '}
          <span className="rounded-pill bg-sunken px-1.75 text-note font-semibold text-ink-3" data-departures-count="">
            {counts.all}
          </span>
        </h2>
        <Chips
          label="Qué salidas ver"
          size="sm"
          value={filter}
          onChange={(v) => selectFilter(v)}
          options={[
            { value: 'upcoming', label: 'Próximas' },
            { value: 'past', label: 'Ya salieron' },
            { value: 'all', label: 'Todas' },
          ]}
        />
      </div>
      {departures.length > 0 && <p className="sr-only">Ordenadas por fecha · {periodTitle(period)}</p>}

      {list.length === 0 ? (
        <div className="border-t border-line px-5 py-7 text-center text-ink-2" data-empty="">
          {departures.length > 0 ? (
            <>
              <p className="font-bold text-ink">No hay salidas {filter === 'upcoming' ? 'próximas' : 'que ya hayan salido'} en este período.</p>
              <p className="mt-1 mb-3">Cambia el filtro para ver las demás.</p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => selectFilter('all', true)}>
                Ver todas ({departures.length})
              </button>
            </>
          ) : (
            <>
              <p className="font-bold text-ink">No hay salidas {periodPhrase(period)}.</p>
              <p className="mt-1 mb-3">Prueba con otro período o quita el filtro.</p>
              {isInitialPeriod(period) ? (
                <a className="btn btn-secondary btn-sm" href="#/planes">
                  Agregar fechas
                </a>
              ) : (
                <button type="button" className="btn btn-secondary btn-sm" onClick={onClearFilter}>
                  Quitar filtro
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <ul aria-label="Salidas del período seleccionado, ordenadas por fecha">
          {visible.map((s) => {
            const full = !s.cancelled && s.total > 0 && s.free === 0;
            const label = `${s.title}, ${longDay(s.date)}`;
            const day = Number(s.date.slice(8));
            return (
              <Fragment key={s.id}>
                <li
                  data-departure-id={s.id}
                  className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 border-t border-line px-4.5 py-3 first:border-t-0 hover:bg-surface-2"
                >
                  <span className="w-12 flex-none rounded-block border border-line bg-surface-2 pt-1 pb-1.5 text-center leading-tight" aria-hidden="true">
                    <small className="block text-note font-semibold tracking-wide text-ink-3 uppercase">{dayAbbr(s.date)}</small>
                    <b className="figure block text-section">{day}</b>
                  </span>
                  <div className="min-w-0 flex-1 basis-0">
                    <a
                      href={`#/salidas/${s.id}`}
                      className="block truncate text-body font-semibold underline-offset-3 hover:underline"
                      aria-label={`Abrir salida de ${label}`}
                    >
                      {s.title}
                    </a>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-detail text-ink-3">
                      <span className="sr-only">{longDay(s.date)},</span>{' '}
                      <span className="inline-flex items-center gap-1.5">
                        <Icon path={ICONS.clock} className="size-3.5" />
                        <span className="figure">{s.time}</span>
                      </span>{' '}
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <Icon path={ICONS.pin} className="size-3.5" />
                        {s.place}
                      </span>{' '}
                      {s.today && <span className="pill pill-today">Hoy</span>}{' '}
                      {s.cancelled ? <StatusPill status="cancelada" /> : s.departed && <span className="pill pill-neutral">Salió</span>}{' '}
                      {s.pending > 0 && <span className="pill pill-warning">{s.pending} sin pagar</span>}
                    </p>
                  </div>
                  <div className="grid w-48 min-w-0 flex-none gap-1.5 max-sm:order-last max-sm:w-full max-sm:pl-15.5">
                    <p className="flex items-center justify-between gap-2 text-detail text-ink-3">
                      <span>
                        <b className="figure font-semibold text-ink">{s.booked}</b> de {s.total} cupos
                      </span>{' '}
                      {full ? (
                        <span className="font-semibold text-ok">Lleno</span>
                      ) : (
                        <span>
                          {s.free} {plural(s.free, 'libre', 'libres')}
                        </span>
                      )}
                    </p>
                    <Meter value={s.booked} max={s.total} label={`${s.booked} de ${s.total} cupos vendidos`} />
                  </div>
                  <div className="flex flex-none items-center gap-0.5">
                    <button
                      type="button"
                      data-plan-btn=""
                      className="icon-button size-8 border-transparent bg-transparent"
                      aria-expanded={open === s.id}
                      aria-controls={`detail-${s.id}`}
                      aria-label={`${label}. Ver quiénes van`}
                      onClick={() => toggle(s.id)}
                    >
                      <Icon path={ICONS.users} className="size-4" />
                    </button>
                    <a
                      href={`#/salidas/${s.id}`}
                      className="icon-button size-8 border-transparent bg-transparent"
                      aria-label={`Ver la salida del ${dayAbbr(s.date)} ${day}`}
                    >
                      <Icon path={ICONS['chevron-right']} className="size-4" />
                    </a>
                  </div>
                </li>
                {open === s.id && (
                  <li id={`detail-${s.id}`} data-detail="" className="border-t border-line bg-canvas px-4.5 pt-3.5 pb-4">
                    <Attendees
                      departure={s}
                      status={attendees[s.id]?.status ?? 'loading'}
                      bookings={attendees[s.id]?.bookings ?? []}
                      onRetry={() => onLoadAttendees(s.id)}
                    />
                  </li>
                )}
              </Fragment>
            );
          })}
        </ul>
      )}

      {list.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line px-4.5 py-2.5 text-detail text-ink-3">
          <span data-showing="">{showingText(filter, visible.length, list.length)}</span>
          <span className="flex items-center gap-4">
            {list.length > limit && (
              <button type="button" className="link" onClick={showMore}>
                Mostrar más ({list.length - limit})
              </button>
            )}
            <a className="link" href="#/planes">
              Ver por plan
            </a>
          </span>
        </div>
      )}
    </section>
  );
}
