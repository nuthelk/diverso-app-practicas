import ErrorAlert from '@/shared/ui/ErrorAlert';
import Spinner from '@/shared/ui/Spinner';
import { plural } from '@/shared/lib/format';
import { longDay } from '../model/dates';
import { spotsText, type AttendeesStatus, type DepartureBooking } from '../model/attendees';
import type { Departure } from '../model/departures';

/** «Quiénes van» de una salida: plan, día y hora, cupos y las reservas vivas (nombre corto y personas), nunca contacto. */
export default function Attendees({
  departure,
  status,
  bookings,
  onRetry,
}: {
  departure: Departure;
  status: AttendeesStatus;
  bookings: DepartureBooking[];
  onRetry: () => void;
}) {
  return (
    <>
      <p className="flex flex-wrap gap-x-6 gap-y-1 text-detail text-ink-2">
        <span data-attendees-date="">
          <b className="text-ink">Quiénes van</b> · {departure.title}, {longDay(departure.date)}, {departure.departed ? 'salió' : 'sale'} a las{' '}
          {departure.time}
        </span>{' '}
        <span data-attendees-spots="">{spotsText(departure)}</span>
      </p>

      <div aria-live="polite">
        {status === 'loading' ? (
          <div className="mt-3 flex items-center gap-2 text-ink-2" role="status">
            <Spinner className="size-5 motion-reduce:animate-none" /> Buscando quiénes van…
          </div>
        ) : status === 'error' ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2" data-attendees-error="">
            <ErrorAlert>No pudimos cargar quiénes van.</ErrorAlert>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
              Reintentar
            </button>
          </div>
        ) : bookings.length === 0 ? (
          <p className="mt-3 text-ink-2" data-attendees-empty="">
            Aún nadie reservó esta salida
          </p>
        ) : (
          <ul className="mt-2 grid gap-x-8 sm:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]" data-bookings="">
            {bookings.map((r) => (
              <li key={r.id} className="flex items-center gap-2.5 border-t border-line py-2" data-booking="">
                <span className="min-w-0 font-semibold">{r.name}</span>{' '}
                {r.pending && (
                  <span className="pill pill-warning" data-pending="">
                    pendiente de pago
                  </span>
                )}{' '}
                <span className="figure ml-auto font-normal whitespace-nowrap text-ink-2" data-pax="">
                  <b className="text-ink">{r.pax}</b> {plural(r.pax, 'persona', 'personas')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
