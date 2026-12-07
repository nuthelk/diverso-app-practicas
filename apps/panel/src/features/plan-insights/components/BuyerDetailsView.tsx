import ErrorAlert from '@/shared/ui/ErrorAlert';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { plural } from '@/shared/lib/format';
import type { BookingTravelers, PlanBuyer, Traveler } from '../model/buyers';
import { birthText, documentText, isMinorOn } from '../model/buyer-details';
import type { DetailsEntry } from '../hooks/useBuyerDetails';

/** El id del panel de datos de una reserva: el botón «Ver datos» lo señala con `aria-controls`. Cada lugar tiene el suyo. */
export const detailsPanelId = (place: 'departure' | 'table', bookingId: string) => `buyer-details-${place}-${bookingId}`;

const NOT_REGISTERED = 'No registrado';

/** Una lista de datos de un viajero: cada término con su valor. */
function FieldList({ fields, className }: { fields: [string, string][]; className: string }) {
  return (
    <dl className={className}>
      {fields.map(([term, value]) => (
        <div key={term} className="min-w-0">
          <dt className="text-note font-bold text-ink-2">{term}</dt>
          <dd className="mt-0.5 font-bold [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const buyerFields = (t: Traveler): [string, string][] => [
  ['Nombre completo', t.fullName],
  ['Documento', documentText(t.documentType, t.documentNumber)],
  ['Fecha de nacimiento', birthText(t.birthDate)],
  ['Teléfono', t.phone || NOT_REGISTERED],
  ['Contacto de emergencia', t.emergencyPhone || NOT_REGISTERED],
  ['Correo', t.email || NOT_REGISTERED],
];

const companionFields = (t: Traveler): [string, string][] => [
  ['Documento', documentText(t.documentType, t.documentNumber)],
  ['Fecha de nacimiento', birthText(t.birthDate)],
  ['Celular', t.phone || NOT_REGISTERED],
  ['Contacto de emergencia', t.emergencyPhone || NOT_REGISTERED],
];

/**
 * Quien compra y, debajo, sus acompañantes. Es menor de edad quien no cumple 18 el día de la salida; si la reserva se hizo
 * antes de que se pidieran los acompañantes, falta alguno de los `pax - 1` y se avisa cuántos.
 */
function TravelersList({ travelers, buyer }: { travelers: BookingTravelers; buyer: PlanBuyer }) {
  const { companions } = travelers;
  const missing = buyer.pax - 1 - companions.length;
  return (
    <>
      <FieldList fields={buyerFields(travelers.buyer)} className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3" />
      {companions.length > 0 && (
        <>
          <h4 className="mt-4 text-note font-bold text-ink-2">Acompañantes ({companions.length})</h4>
          <ul className="mt-2 grid gap-3">
            {companions.map((c, i) => (
              <li key={i} className="rounded-leaf-sm border border-line bg-surface p-3">
                <p className="flex flex-wrap items-center gap-2 font-bold [overflow-wrap:anywhere]">
                  {c.fullName}
                  {c.birthDate && isMinorOn(c.birthDate, buyer.date) && <span className="pill pill-warning">Menor de edad</span>}
                </p>
                <FieldList fields={companionFields(c)} className="mt-2 grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4" />
              </li>
            ))}
          </ul>
        </>
      )}
      {missing > 0 && (
        <p className="mt-3 text-detail text-ink-2">
          Faltan los datos de {missing} {plural(missing, 'acompañante', 'acompañantes')}: la reserva se hizo antes de que se pidieran.
        </p>
      )}
    </>
  );
}

/**
 * Los datos completos de los viajeros de una reserva pagada, bajo su fila: llegando, con su error y un reintento, o quien
 * compra con sus acompañantes y la razón por la que se comparten. Celulares y correo son texto: la agencia opera el viaje
 * por sus propios medios.
 */
export default function BuyerDetailsView({
  buyer,
  place,
  entry,
  onRetry,
}: {
  buyer: PlanBuyer;
  place: 'departure' | 'table';
  entry: DetailsEntry;
  onRetry: () => void;
}) {
  const name = buyer.shortName;
  return (
    <section
      id={detailsPanelId(place, buyer.bookingId)}
      aria-label={`Datos completos de ${name}`}
      className="rounded-leaf-sm border border-line bg-fog-2 p-4"
    >
      <p className="section-label">Datos completos · {name}</p>
      {entry.status === 'loading' && (
        <p role="status" aria-label={`Cargando los datos de ${name}`} className="mt-3 text-detail text-ink-2">
          Cargando los datos…
        </p>
      )}
      {entry.status === 'error' && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ErrorAlert>{entry.message}</ErrorAlert>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
            Reintentar
          </button>
        </div>
      )}
      {entry.status === 'ready' && (
        <>
          <TravelersList travelers={entry.details} buyer={buyer} />
          <p className="mt-3 flex items-start gap-2 text-detail text-ink-2">
            <Icon path={ICONS.shield} className="mt-0.5 size-4 text-fern" />
            Datos compartidos para operar el viaje y el seguro (Ley 1581).
          </p>
        </>
      )}
    </section>
  );
}
