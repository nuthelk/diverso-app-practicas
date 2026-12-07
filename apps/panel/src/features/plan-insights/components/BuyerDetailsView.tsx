import ErrorAlert from '@/shared/ui/ErrorAlert';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import type { PlanBuyer } from '../model/buyers';
import { birthText, documentText } from '../model/buyer-details';
import type { DetailsEntry } from '../hooks/useBuyerDetails';

/** El id del panel de datos de una reserva: el botón «Ver datos» lo señala con `aria-controls`. Cada lugar tiene el suyo. */
export const detailsPanelId = (place: 'departure' | 'table', bookingId: string) => `buyer-details-${place}-${bookingId}`;

/**
 * Los datos completos de un viajero pagado, bajo su fila: llegando, con su error y un reintento, o la lista de datos con
 * la razón por la que se comparten. Teléfono y correo son texto: la agencia opera el viaje por sus propios medios.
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
          <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-5">
            {[
              ['Nombre completo', entry.details.fullName],
              ['Documento', documentText(entry.details.documentType, entry.details.documentNumber)],
              ['Fecha de nacimiento', birthText(entry.details.birthDate)],
              ['Teléfono', entry.details.phone || 'No registrado'],
              ['Correo', entry.details.email || 'No registrado'],
            ].map(([term, value]) => (
              <div key={term} className="min-w-0">
                <dt className="text-note font-bold text-ink-2">{term}</dt>
                <dd className="mt-0.5 font-bold [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 flex items-start gap-2 text-detail text-ink-2">
            <Icon path={ICONS.shield} className="mt-0.5 size-4 text-fern" />
            Datos compartidos para operar el viaje y el seguro (Ley 1581).
          </p>
        </>
      )}
    </section>
  );
}
