import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import StatusPill from '@/shared/ui/StatusPill';
import { shortDate } from '@/shared/lib/format';
import { categoryLabel, isCancelled } from '@/features/plans/model/plan';
import { departureTimeText } from '@/features/plan-insights/model/departures';
import { departureStateText, occupancyText, type DepartureSheet, type DepartureTotals } from '../model/departure';
import DownloadMenu from './DownloadMenu';
import { DEPARTURE_ICONS } from './icons';

/** Migas «Planes / <plan> / <fecha>»: la última es la página actual. */
function Breadcrumbs({ sheet }: { sheet: DepartureSheet }) {
  const { plan, date } = sheet;
  return (
    <nav aria-label="Ruta de navegación" className="print:hidden">
      <ol className="flex flex-wrap items-center gap-x-2 text-detail">
        <li>
          <a href="#/planes" className="link inline-flex min-h-11 items-center">
            Planes
          </a>
        </li>
        <li className="before:mr-2 before:text-ink-3 before:content-['/']">
          <a href={`#/planes/${plan.id}`} className="link inline-flex min-h-11 items-center">
            {plan.titulo}
          </a>
        </li>
        <li className="before:mr-2 before:text-ink-3 before:content-['/']">
          <span aria-current="page" className="text-ink-2">
            {shortDate(date.fecha)}
          </span>
        </li>
      </ol>
    </nav>
  );
}

/**
 * La cabecera de la salida: migas, fecha y hora grandes con su estado, el plan y el punto de encuentro, la ocupación con sus
 * cupos confirmados y por pagar, y las acciones «Imprimir lista» y «Descargar». Al imprimir se ocultan migas y acciones (`PrintHeader` da el encabezado de la hoja).
 */
export default function DepartureHeader({ sheet, totals, now }: { sheet: DepartureSheet; totals: DepartureTotals; now: Date }) {
  const { plan, date } = sheet;
  const state = departureStateText(date.fecha, now);
  const share = (seats: number) => `${date.cupo_total > 0 ? Math.min(100, (seats / date.cupo_total) * 100) : 0}%`;

  return (
    <header>
      <Breadcrumbs sheet={sheet} />
      <div className="mt-1 flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        <div className="min-w-0 flex-1 basis-[420px]">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <h1 className="figure text-figure-lg max-sm:text-page">
              <span className="sr-only">Salida del </span>
              {shortDate(date.fecha)} · {departureTimeText(plan.hora_salida)}
            </h1>
            {isCancelled(date) ? <StatusPill status="cancelada" /> : <span className={`pill ${state === 'Hoy' ? 'pill-today' : 'pill-neutral'}`}>{state}</span>}
          </div>
          <p className="mt-1.5 text-lead">
            <a href={`#/planes/${plan.id}`} className="link">
              {plan.titulo}
            </a>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-ink-2">
            {plan.punto_encuentro && (
              <span className="inline-flex items-center gap-1.5">
                <Icon path={ICONS.map} className="size-4" />
                Punto de encuentro: {plan.punto_encuentro}
              </span>
            )}
            <span>
              {plan.destino} · {categoryLabel(plan.categoria)} · {plan.duracion_texto}
            </span>
          </p>
        </div>

        <div className="grid min-w-[280px] flex-[0_1_460px] gap-3 pt-1">
          <div>
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-detail text-ink-2">
              <b className="figure text-lead text-ink">{occupancyText(date)}</b>
              <span>cupos ocupados</span>
            </p>
            <div
              role="img"
              aria-label={`${totals.confirmed} cupos confirmados y ${totals.pending} por pagar, de ${date.cupo_total}`}
              className="mt-1.5 flex h-2 overflow-hidden rounded-pill border border-edge bg-fog-2"
            >
              <i className="block h-full bg-fern" style={{ width: share(totals.confirmed) }}></i>
              <i className="block h-full bg-peak" style={{ width: share(totals.pending) }}></i>
            </div>
            <p className="mt-1 text-detail text-ink-2">
              {totals.confirmed} confirmados · {totals.pending} por pagar · {totals.reservations} {totals.reservations === 1 ? 'reserva' : 'reservas'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
              <Icon path={DEPARTURE_ICONS.print} />
              Imprimir lista
            </button>
            <DownloadMenu sheet={sheet} />
          </div>
        </div>
      </div>
    </header>
  );
}
