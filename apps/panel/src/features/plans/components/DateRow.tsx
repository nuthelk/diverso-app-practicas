import ErrorAlert from '@/shared/ui/ErrorAlert';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { longDate, plural, proseDate } from '@/shared/lib/format';
import { canCancelDeparture, type Plan, type PlanDate } from '../model/plan';
import { canDeleteDate, DATE_STATUS_LABELS, dateTile, reservedPercent, reservedSeats, type DateStatus } from '../model/plan-dates';
import type { PreviewState } from '../hooks/useDepartureCancellation';
import CancelledDateDetails from './CancelledDateDetails';

/** El chip de estado: tinta y fondo que llegan a AA en claro y en oscuro (los de `.pill-*`). */
const STATUS_CHIP: Record<DateStatus, string> = {
  free: 'border border-edge text-ink-2',
  booked: 'pill-ok',
  full: 'pill-warning',
  cancelled: 'pill-error',
  past: 'pill-neutral',
};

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
 * Una salida en la lista por meses: la ficha del día, sus cupos libres con la barra de ocupación, el estado y solo la
 * acción que le corresponde: «Eliminar» si está libre, «Cancelar salida» si tiene reservas (o está llena), «Ver detalle»
 * si está cancelada. Una que ya salió es de solo lectura.
 */
export default function DateRow({
  plan,
  planDate: d,
  status,
  now,
  detailsId,
  removeError,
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
  onRemove: () => void;
  onCancel: () => void;
  cancelledRow: CancelledRowProps;
}) {
  const tile = dateTile(d.fecha);
  const day = proseDate(d.fecha);
  const cancelled = status === 'cancelled';

  return (
    <li data-date={d.fecha} className="border-b border-line">
      <div
        className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 py-2.5
        md:grid-cols-[3.5rem_minmax(0,1fr)_8rem_10.5rem] md:gap-x-5"
      >
        <div
          aria-hidden="true"
          className={`flex size-14 flex-col items-center justify-center rounded-leaf-sm border border-line leading-tight ${
            cancelled ? 'bg-heliconia-bg' : 'bg-fog-2'
          }`}
        >
          <span className="text-note text-ink-2">{tile.weekday}</span>
          <span className="figure text-section font-bold text-ink">{tile.day}</span>
        </div>

        <div className="min-w-0">
          <span className="sr-only">{longDate(d.fecha)}: </span>
          {cancelled ? (
            <p className="flex flex-col">
              <span className="font-semibold text-ink-2">Salida cancelada</span>{' '}
              <span className="text-detail text-ink-3">
                Tenía {d.cupo_total} {plural(d.cupo_total, 'cupo', 'cupos')}
              </span>
            </p>
          ) : (
            <Occupancy planDate={d} status={status} />
          )}
        </div>

        {/* En pantallas angostas el estado y la acción van en una segunda línea; desde `md`, en sus columnas. */}
        <div className="col-start-2 flex flex-wrap items-center justify-between gap-3 md:contents">
          <div className="flex">
            <span className={`pill h-7 px-3 text-detail ${STATUS_CHIP[status]}`}>{DATE_STATUS_LABELS[status]}</span>
          </div>
          <div className="flex justify-end">
            {canDeleteDate(plan, d, now) && (
              <button
                type="button"
                className="grid size-11 shrink-0 place-items-center rounded-pill border border-line text-ink-2 transition-colors
                hover:border-heliconia hover:bg-heliconia-bg hover:text-heliconia motion-reduce:transition-none"
                title="Eliminar fecha"
                aria-label={`Eliminar la fecha del ${day}`}
                onClick={onRemove}
              >
                <Icon path={ICONS.trash} className="size-5" />
              </button>
            )}
            {canCancelDeparture(plan, d, now) && (
              <button
                type="button"
                className="btn btn-danger whitespace-nowrap"
                aria-label={`Cancelar salida del ${day}`}
                onClick={onCancel}
              >
                Cancelar salida
              </button>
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
      </div>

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
      {removeError && <ErrorAlert className="mb-3 md:ml-19">{removeError}</ErrorAlert>}
    </li>
  );
}

/** «12 de 16 cupos libres · 4 reservados» y la barra de ocupación (con su texto para lectores de pantalla). */
function Occupancy({ planDate: d, status }: { planDate: PlanDate; status: DateStatus }) {
  const reserved = reservedSeats(d);
  const full = status === 'full';
  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className={`font-semibold ${full ? 'text-peak' : status === 'past' ? 'text-ink-2' : 'text-ink'}`}>
          <span className="figure">
            {d.cupo_disponible} de {d.cupo_total}
          </span>{' '}
          cupos libres
        </span>{' '}
        <span className="text-detail text-ink-2">
          {reserved > 0 ? `${reserved} ${plural(reserved, 'reservado', 'reservados')}` : 'Sin reservas'}
        </span>
      </p>
      <div
        role="img"
        aria-label={`${reserved} de ${d.cupo_total} cupos reservados`}
        className="flex h-2 overflow-hidden rounded-pill bg-line"
      >
        <div className={`rounded-pill ${full ? 'bg-peak' : 'bg-fern'}`} style={{ width: `${reservedPercent(d)}%` }} />
      </div>
    </div>
  );
}
