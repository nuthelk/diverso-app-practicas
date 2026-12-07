import Icon from '@/shared/ui/Icon';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { ICONS } from '@/shared/ui/icons';
import { arrivalSummary, type DepartureBooking } from '../model/departure';
import { DEPARTURE_ICONS } from './icons';

const STEP_BUTTON =
  'grid size-10 shrink-0 place-items-center rounded-pill border border-edge bg-surface text-ink hover:bg-fog-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-45';

/**
 * El check-in de una reserva pagada: «Llegaron N de M» con − y +, «No se presentó» (0) y «Sin registrar» (null). Los
 * botones se deshabilitan con `aria-disabled` (y no con `disabled`) para no perder el foco mientras se guarda un cambio ni
 * esconderle al lector de pantalla el motivo (`describedBy`). `enabled` es la ventana del check-in; `busy`, un cambio guardándose.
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
  /** Id del texto que explica por qué no se puede registrar. */
  describedBy?: string;
  onChange: (arrived: number | null) => void;
}) {
  const name = booking.buyer.fullName;
  const count = booking.arrived ?? 0;
  const blocked = !enabled || busy;
  const summary = arrivalSummary(booking);
  // Un clic en un botón deshabilitado no hace nada, pero el botón sigue en el orden del teclado.
  const act = (allowed: boolean, next: number | null) => () => allowed && !blocked && onChange(next);

  return (
    <div role="group" aria-label={`Llegadas de ${name}`} aria-describedby={describedBy} className="grid gap-1.5">
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={STEP_BUTTON}
          aria-label={`Quitar una llegada de ${name}`}
          aria-disabled={blocked || count <= 0}
          onClick={act(count > 0, count - 1)}
        >
          <Icon path={DEPARTURE_ICONS.minus} />
        </button>
        <span aria-live="polite" className="figure min-w-[8.5rem] text-center whitespace-nowrap">
          Llegaron {count} de {booking.pax}
        </span>
        <button
          type="button"
          className={STEP_BUTTON}
          aria-label={`Llegó una persona más de ${name}`}
          aria-disabled={blocked || count >= booking.pax}
          onClick={act(count < booking.pax, count + 1)}
        >
          <Icon path={ICONS.plus} />
        </button>
      </div>
      {summary && (
        <p className={`flex items-center gap-1 text-detail ${booking.arrived === booking.pax ? 'font-bold text-fern' : 'text-ink-2'}`}>
          {booking.arrived === booking.pax && <Icon path={ICONS.check} className="size-4" />}
          {summary}
        </p>
      )}
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          className="chip"
          aria-pressed={booking.arrived === 0}
          aria-label={`No se presentó: ${name}`}
          aria-disabled={blocked}
          onClick={act(true, 0)}
        >
          No se presentó
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={booking.arrived === null}
          aria-label={`Sin registrar: ${name}`}
          aria-disabled={blocked}
          onClick={act(true, null)}
        >
          Sin registrar
        </button>
      </div>
      {error && <ErrorAlert className="text-detail">{error}</ErrorAlert>}
    </div>
  );
}
