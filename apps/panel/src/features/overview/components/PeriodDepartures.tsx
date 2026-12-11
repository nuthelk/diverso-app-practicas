import { Fragment, useRef, useState } from 'react';
import Chips from '@/shared/ui/Chips';
import Icon from '@/shared/ui/Icon';
import StatusPill from '@/shared/ui/StatusPill';
import { ICONS } from '@/shared/ui/icons';
import { cop, plural } from '@/shared/lib/format';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { shortDay, longDay } from '../model/dates';
import { isInitialPeriod, periodTitle, periodPhrase, type Period } from '../model/period';
import {
  countsByFilter,
  filterDepartures,
  initialFilter,
  DEPARTURES_PER_PAGE,
  showingText,
  departuresTotals,
  type DeparturesFilter,
  type Departure,
} from '../model/departures';
import type { DepartureAttendees } from '../hooks/useAttendees';
import Attendees from './Attendees';

/**
 * «Salidas del período»: tabla con la ocupación, los pendientes de pago y lo vendido de cada salida, el filtro «Qué
 * salidas ver» y, bajo cada fila, «Ver quiénes van». Quien la usa la vuelve a montar al cambiar de período (`key`):
 * el filtro, las filas visibles y la fila abierta arrancan de nuevo.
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
  const totals = departuresTotals(list);

  // Con `display: block` en pantallas angostas las filas pierden su semántica de tabla: el rol la conserva (como TablaDatos).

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
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 px-5 pt-4 pb-3">
        <div>
          <h2 id="h-departures" className="text-section">
            Salidas del período
          </h2>
          {departures.length > 0 && <p className="mt-0.5 text-detail text-ink-2">Ordenadas por fecha · {periodTitle(period)}</p>}
        </div>
        <Chips
          label="Qué salidas ver"
          value={filter}
          onChange={(v) => selectFilter(v)}
          options={[
            { value: 'upcoming', label: 'Próximas', count: counts.upcoming },
            { value: 'past', label: 'Ya salieron', count: counts.past },
            { value: 'all', label: 'Todas', count: counts.all },
          ]}
        />
      </div>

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
        <>
          <div className="ledger-stack overflow-x-auto">
            <table className="ledger" role="table">
              <caption className="sr-only">Salidas del período seleccionado, ordenadas por fecha</caption>
              <thead>
                <tr>
                  <th scope="col">Fecha y hora</th>
                  <th scope="col">Plan</th>
                  <th scope="col">Ocupación</th>
                  <th scope="col" className="num">
                    Viajeros
                  </th>
                  <th scope="col" className="num">
                    Pendientes
                  </th>
                  <th scope="col" className="num">
                    Vendido
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {visible.map((s) => (
                  <Fragment key={s.id}>
                    <tr role="row" data-departure-id={s.id}>
                      <td role="cell" data-th="Fecha y hora" data-primary="">
                        <span className="whitespace-nowrap">
                          <b>{shortDay(s.date)}</b> {s.today && <span className="pill pill-today">Hoy</span>}{' '}
                          {s.cancelled ? <StatusPill status="cancelada" /> : s.departed && <span className="pill pill-neutral">Salió</span>}{' '}
                          <span className="figure ml-1.5 text-detail font-normal text-ink-2">{s.time}</span>
                        </span>
                        <a
                          href={`#/salidas/${s.id}`}
                          className="link mt-0.5 block w-fit text-detail font-bold"
                          aria-label={`Abrir salida de ${s.title}, ${longDay(s.date)}`}
                        >
                          Abrir salida
                        </a>
                      </td>
                      <td role="cell" data-th="Plan" data-primary="">
                        <button
                          type="button"
                          data-plan-btn=""
                          className="-ml-2.5 inline-flex min-h-10 items-center gap-1.5 rounded-field px-2.5 text-left font-semibold hover:bg-sunken"
                          aria-expanded={open === s.id}
                          aria-controls={`detail-${s.id}`}
                          aria-label={`${s.title}, ${longDay(s.date)}. Ver quiénes van`}
                          onClick={() => toggle(s.id)}
                        >
                          {s.title}{' '}
                          <Icon path={ICONS.chevron} className={`size-4 transition-transform ${open === s.id ? 'rotate-180' : ''}`} />
                        </button>
                      </td>
                      <td role="cell" data-th="Ocupación">
                        <span className="flex items-center gap-2.5 whitespace-nowrap">
                          <span
                            className="block h-2 w-24 shrink-0 overflow-hidden rounded-pill border border-edge bg-sunken max-[820px]:w-full max-[820px]:max-w-48"
                            aria-hidden="true"
                          >
                            <i className="block h-full bg-primary" style={{ width: `${s.percent}%` }}></i>
                          </span>{' '}
                          <span className="figure min-w-14 text-detail">
                            {s.booked}/{s.total} <span className="sr-only">cupos ocupados</span>
                          </span>{' '}
                          {!s.cancelled && s.total > 0 && s.free === 0 && <span className="pill pill-ok">Lleno</span>}
                        </span>
                      </td>
                      <td role="cell" className="num" data-th="Viajeros">
                        {s.booked}
                      </td>
                      <td role="cell" className="num" data-th="Pendientes">
                        {s.pending > 0 ? <span className="pill pill-warning">{s.pending}</span> : <span className="text-ink-3">0</span>}
                      </td>
                      <td role="cell" className="num font-bold" data-th="Vendido">
                        {cop(s.sold)}
                      </td>
                    </tr>
                    {open === s.id && (
                      <tr role="row" id={`detail-${s.id}`} data-detail="">
                        <td role="cell" colSpan={6} data-primary="" className="bg-canvas p-0">
                          <div className="px-5 pt-3.5 pb-4 max-[820px]:px-0">
                            <Attendees
                              departure={s}
                              status={attendees[s.id]?.status ?? 'loading'}
                              bookings={attendees[s.id]?.bookings ?? []}
                              onRetry={() => onLoadAttendees(s.id)}
                            />
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
              <tfoot role="rowgroup">
                <tr role="row" className="max-[820px]:flex-wrap max-[820px]:gap-y-1">
                  <th scope="row" colSpan={3} role="rowheader">
                    Total · {totals.departures} {plural(totals.departures, 'salida', 'salidas')}
                  </th>
                  <td role="cell" className="num">
                    <span className="hidden font-normal text-ink-2 max-[820px]:inline">Viajeros</span> {totals.travelers}
                  </td>
                  <td role="cell" className="num">
                    <span className="hidden font-normal text-ink-2 max-[820px]:inline">Pendientes</span> {totals.pending}
                  </td>
                  <td role="cell" className="num">
                    <span className="hidden font-normal text-ink-2 max-[820px]:inline">Vendido</span> {cop(totals.sold)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-detail text-ink-2">
            <span data-showing="">{showingText(visible.length, list.length)}</span>
            {list.length > limit && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={showMore}>
                Mostrar más ({list.length - limit})
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
