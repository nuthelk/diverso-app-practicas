import Icon from '@/shared/ui/Icon';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { ICONS } from '@/shared/ui/icons';
import { arrivalSummary, clockText, type DepartureBooking } from '../model/departure';

/** Los botones se deshabilitan con `aria-disabled` (y no con `disabled`) para no perder el foco ni esconderle al lector de pantalla el motivo. */
const DISABLED = 'aria-disabled:cursor-not-allowed aria-disabled:opacity-45';
const STEP_BUTTON = `icon-button size-7 ${DISABLED}`;

/**
 * El check-in de una reserva pagada: «Marcar llegada» registra a todas las personas con la hora, «Llegó 6:48 a. m.» lo
 * dice y «Deshacer» vuelve a «sin registrar». «No se presentó» guarda 0. En una reserva de varias personas, − y + ajustan
 * cuántas llegaron («Llegaron 2 de 3»). Los botones que pueden seguir tras un clic (el principal, «No se presentó», − y +)
 * son los mismos elementos mientras cambia el estado, así el foco no se pierde. `enabled` es la ventana del check-in;
 * `busy`, un cambio guardándose; `describedBy`, el texto que explica por qué no se puede registrar.
 */
export default function CheckinStepper({
  booking,
  enabled,
  busy,
  error,
  describedBy,
  onChange,
}: {
  booking: DepartureBooking;
  enabled: boolean;
  busy: boolean;
  error?: string;
  describedBy?: string;
  onChange: (arrived: number | null) => void;
}) {
  const name = booking.buyer.fullName;
  const { arrived, pax } = booking;
  const count = arrived ?? 0;
  const blocked = !enabled || busy;
  const registered = arrived !== null;
  const all = arrived === pax;
  const time = booking.checkinAt ? clockText(booking.checkinAt) : null;
  const missing = arrived !== null && arrived > 0 ? arrivalSummary(booking) : null;
  // Un clic en un botón deshabilitado no hace nada, pero el botón sigue en el orden del teclado.
  const act = (allowed: boolean, next: number | null) => () => allowed && !blocked && onChange(next);

  return (
    <div role="group" aria-label={`Llegadas de ${name}`} aria-describedby={describedBy} className="grid gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        {pax > 1 && registered && (
          <button
            type="button"
            className={STEP_BUTTON}
            aria-label={`Quitar una llegada de ${name}`}
            aria-disabled={blocked || count <= 0}
            onClick={act(count > 0, count - 1)}
          >
            <Icon path={ICONS.minus} className="size-3.5" />
          </button>
        )}
        {registered && (arrived > 0 || pax > 1) && (
          <span aria-live="polite" className={`inline-flex items-center gap-1 text-detail font-semibold whitespace-nowrap ${all ? 'text-ok' : 'text-ink-2'}`}>
            {all && <Icon path={ICONS['check-circle']} className="size-4" />}
            {all ? `Llegó${time ? ` ${time}` : ''}` : `Llegaron ${count} de ${pax}`}
          </span>
        )}
        {pax > 1 && registered && (
          <button
            type="button"
            className={STEP_BUTTON}
            aria-label={`Llegó una persona más de ${name}`}
            aria-disabled={blocked || count >= pax}
            onClick={act(count < pax, count + 1)}
          >
            <Icon path={ICONS.plus} className="size-3.5" />
          </button>
        )}
        <button
          type="button"
          className={registered ? `btn btn-text btn-sm ${DISABLED}` : `btn btn-secondary btn-sm ${DISABLED}`}
          aria-label={registered ? `Deshacer la llegada de ${name}` : `Marcar llegada de ${name}`}
          aria-disabled={blocked}
          onClick={act(true, registered ? null : pax)}
        >
          {registered ? 'Deshacer' : 'Marcar llegada'}
        </button>
        {(arrived === null || arrived === 0) && (
          <button
            type="button"
            className={`btn btn-text btn-sm ${arrived === 0 ? 'font-semibold text-ink' : ''} ${DISABLED}`}
            aria-pressed={arrived === 0}
            aria-label={`No se presentó: ${name}`}
            aria-disabled={blocked}
            onClick={act(true, 0)}
          >
            No se presentó
          </button>
        )}
      </div>
      {missing && <p className="text-note text-ink-3">{missing}</p>}
      {error && <ErrorAlert className="text-detail">{error}</ErrorAlert>}
    </div>
  );
}
