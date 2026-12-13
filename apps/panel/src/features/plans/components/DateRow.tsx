import { useId, type ReactNode } from 'react';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Meter from '@/shared/ui/Meter';
import { longDate, plural, proseDate, shortDate } from '@/shared/lib/format';
import { canCancelDeparture, type Plan, type PlanDate } from '../model/plan';
import {
  canDeleteDate,
  canEditSpots,
  DATE_STATUS_LABELS,
  dateTile,
  reservedSeats,
  spotsLimits,
  spotsProblem,
  type DateStatus,
} from '../model/plan-dates';
import { shortTime } from '../model/policy';
import type { PreviewState } from '../hooks/useDepartureCancellation';
import CancelledDateDetails from './CancelledDateDetails';
import DateSpotsStepper from './DateSpotsStepper';

/** El chip de estado: tinta y fondo que llegan a AA en claro y en oscuro (los de `.pill-*`). */
const STATUS_CHIP: Record<DateStatus, string> = {
  free: 'border border-edge text-ink-2',
  booked: 'pill-ok',
  full: 'pill-warning',
  cancelled: 'pill-error',
  past: 'pill-neutral',
};

/** Por qué no se puede quitar una fecha con reservas: se ve al pasar el puntero o enfocar el botón. */
const PAID_BOOKINGS_REASON = 'Tiene reservas pagadas';

/** Lo que una fecha cancelada necesita de «Fechas y cupos»: sus reembolsos, el reintento y si su detalle está abierto. */
export interface CancelledRowProps {
  refunds: PreviewState;
  retrying: boolean;
  retryError?: string;
  onRetry: () => void;
  expanded: boolean;
  onToggle: () => void;
}

/**
 * Una salida en la lista por meses: la ficha del día, su hora, los cupos con su barra de ocupación, el estado, el cupo
 * editable y las acciones que le corresponden: «Eliminar» si está libre (con reservas queda desactivado y dice por qué),
 * «Cancelar salida» si tiene reservas (o está llena) y «Ver detalle» si está cancelada. Una que ya salió es de solo lectura.
 *
 * La ficha del día y el título enlazan a la página de la salida (`#/salidas/:id`, con sus viajeros): también las que ya
 * salieron y las canceladas. El enlace que se nombra y se recorre con el teclado es el del título; la ficha es el mismo
 * destino para el puntero. La fila entera no es clicable porque lleva sus propios controles.
 */
export default function DateRow({
  plan,
  planDate: d,
  status,
  now,
  detailsId,
  removeError,
  spots,
  onSpots,
  onRemove,
  onCancel,
  cancelledRow,
}: {
  plan: Pick<Plan, 'hora_salida'>;
  planDate: PlanDate;
  status: DateStatus;
  /** El mismo «ahora» con que se calculó `status`: las acciones no se contradicen con el estado. */
  now: Date;
  /** Id del detalle de una cancelada (para `aria-controls`). */
  detailsId: string;
  removeError?: string;
  /** El cupo total del control: el guardado o el que se está editando (null si el campo está vacío). */
  spots: number | null;
  onSpots: (spots: number | null) => void;
  onRemove: () => void;
  onCancel: () => void;
  cancelledRow: CancelledRowProps;
}) {
  const uid = useId();
  const tile = dateTile(d.fecha);
  const day = proseDate(d.fecha);
  const date = shortDate(d.fecha);
  const departureHref = `#/salidas/${d.id}`;
  const cancelled = status === 'cancelled';
  const editable = canEditSpots(plan, d, now);
  const spotsIssue = editable ? spotsProblem(d, spots) : null;
  const holdsBookings = editable && !canDeleteDate(plan, d, now);

  return (
    <li data-date={d.fecha} className="border-t border-line first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
        <a
          href={departureHref}
          aria-hidden="true"
          tabIndex={-1}
          className={`flex size-12 shrink-0 flex-col items-center justify-center rounded-block border border-line leading-tight transition-colors hover:border-edge motion-reduce:transition-none ${
            cancelled ? 'bg-bad-soft' : 'bg-sunken'
          }`}
        >
          <span className="text-note text-ink-2">{tile.weekday}</span>
          <span className="figure text-lead font-bold text-ink">{tile.day}</span>
        </a>

        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1.5">
          <span className="sr-only">{longDate(d.fecha)}: </span>
          {cancelled ? (
            <>
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <DepartureLink href={departureHref} label={`Ver la salida cancelada del ${date}`} className="text-ink-2">
                  Salida cancelada
                </DepartureLink>{' '}
                <span className={`pill ${STATUS_CHIP[status]}`}>{DATE_STATUS_LABELS[status]}</span>
              </p>
              <p className="text-detail text-ink-3">
                Tenía {d.cupo_total} {plural(d.cupo_total, 'cupo', 'cupos')}
              </p>
            </>
          ) : (
            <>
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-detail whitespace-nowrap">
                <DepartureLink href={departureHref} label={`Ver la salida del ${date}`}>
                  {date}
                </DepartureLink>
                <span className="inline-flex items-center gap-1 text-ink-3">
                  <Icon path={ICONS.clock} className="size-3.5" />
                  {shortTime(plan.hora_salida)}
                </span>
                <span className={`pill ${STATUS_CHIP[status]}`}>{DATE_STATUS_LABELS[status]}</span>
              </p>
              <Occupancy planDate={d} status={status} />
            </>
          )}
        </div>

        {editable && (
          <DateSpotsStepper
            label={`Cupo de la fecha del ${day}`}
            value={spots}
            {...spotsLimits(d)}
            invalid={spotsIssue !== null}
            describedBy={spotsIssue ? `${uid}-spots` : undefined}
            onChange={onSpots}
          />
        )}

        <div className="flex items-center justify-end gap-1.5">
          {canCancelDeparture(plan, d, now) && (
            <button
              type="button"
              className="btn btn-danger btn-sm whitespace-nowrap"
              aria-label={`Cancelar salida del ${day}`}
              onClick={onCancel}
            >
              Cancelar salida
            </button>
          )}
          {canDeleteDate(plan, d, now) && (
            <button
              type="button"
              className="icon-button size-8 border-transparent bg-transparent hover:border-bad hover:bg-bad-soft hover:text-bad"
              title="Eliminar fecha"
              aria-label={`Eliminar la fecha del ${day}`}
              onClick={onRemove}
            >
              <Icon path={ICONS.trash} className="size-4" />
            </button>
          )}
          {holdsBookings && (
            // Desactivado pero enfocable: el motivo se ve al pasar o enfocar y lo oye el lector (`aria-describedby`).
            <span className="group relative inline-flex">
              <button
                type="button"
                className="icon-button size-8 cursor-not-allowed border-transparent bg-transparent opacity-45 hover:bg-transparent hover:text-ink-2"
                aria-disabled="true"
                aria-label={`Eliminar la fecha del ${day}`}
                aria-describedby={`${uid}-why`}
              >
                <Icon path={ICONS.trash} className="size-4" />
              </button>
              <span
                id={`${uid}-why`}
                role="tooltip"
                className="pointer-events-none absolute right-0 bottom-[calc(100%+6px)] z-20 rounded-soft bg-ink px-2.5 py-1.5 text-note font-semibold whitespace-nowrap text-canvas opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 motion-reduce:transition-none"
              >
                {PAID_BOOKINGS_REASON}
              </span>
            </span>
          )}
          {cancelled && (
            <button
              type="button"
              className="btn btn-text whitespace-nowrap"
              aria-expanded={cancelledRow.expanded}
              aria-controls={detailsId}
              onClick={cancelledRow.onToggle}
            >
              {cancelledRow.expanded ? 'Ocultar detalle' : 'Ver detalle'}
              <span className="sr-only"> de la salida del {day}</span>
              <Icon
                path={ICONS.chevron}
                className={`size-4 transition-transform motion-reduce:transition-none ${cancelledRow.expanded ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </div>
      </div>

      {spotsIssue && (
        <p id={`${uid}-spots`} className="pb-2 text-detail text-bad md:ml-15">
          {spotsIssue}
        </p>
      )}
      {cancelled && cancelledRow.expanded && (
        <CancelledDateDetails
          id={detailsId}
          planDate={d}
          refunds={cancelledRow.refunds}
          retrying={cancelledRow.retrying}
          retryError={cancelledRow.retryError}
          onRetry={cancelledRow.onRetry}
        />
      )}
      {removeError && <ErrorAlert className="mb-3 md:ml-15">{removeError}</ErrorAlert>}
    </li>
  );
}

/** El título de la fila como enlace a la página de la salida; la flecha avisa que lleva a otra página. */
function DepartureLink({ href, label, className = '', children }: { href: string; label: string; className?: string; children: ReactNode }) {
  return (
    <a href={href} aria-label={label} className={`inline-flex items-center gap-0.5 font-semibold underline-offset-3 hover:underline ${className}`}>
      {children}
      <Icon path={ICONS['chevron-right']} className="size-3.5 text-ink-3" />
    </a>
  );
}

/** La barra de ocupación y «12 de 16 cupos libres · 4 reservados» (con su nombre para lectores de pantalla). */
function Occupancy({ planDate: d, status }: { planDate: PlanDate; status: DateStatus }) {
  const reserved = reservedSeats(d);
  return (
    <div className="flex flex-col gap-1">
      <Meter value={reserved} max={d.cupo_total} label={`${reserved} de ${d.cupo_total} cupos reservados`} />
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-note text-ink-3">
        <span className={`font-semibold ${status === 'full' ? 'text-star' : 'text-ink-2'}`}>
          <span className="figure">
            {d.cupo_disponible} de {d.cupo_total}
          </span>{' '}
          cupos libres
        </span>{' '}
        <span>{reserved > 0 ? `${reserved} ${plural(reserved, 'reservado', 'reservados')}` : 'Sin reservas'}</span>
      </p>
    </div>
  );
}
