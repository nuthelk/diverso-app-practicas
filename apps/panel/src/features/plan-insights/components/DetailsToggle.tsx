import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import type { useBuyerDetails } from '../hooks/useBuyerDetails';
import type { PlanBuyer } from '../model/buyers';
import { detailsPanelId } from './BuyerDetailsView';

export type BuyerDetailsState = ReturnType<typeof useBuyerDetails>;

/** «Ver datos» / «Ocultar datos» de una reserva pagada: pide los datos al abrir y los olvida al cerrar. */
export default function DetailsToggle({
  buyer,
  place,
  details,
}: {
  buyer: PlanBuyer;
  place: 'departure' | 'table';
  details: BuyerDetailsState;
}) {
  const open = buyer.bookingId in details.entries;
  return (
    <button
      type="button"
      className="btn btn-text btn-sm whitespace-nowrap"
      aria-expanded={open}
      aria-controls={detailsPanelId(place, buyer.bookingId)}
      aria-label={`${open ? 'Ocultar' : 'Ver'} datos de ${buyer.shortName}`}
      onClick={() => (open ? details.hide(buyer.bookingId) : details.show(buyer.bookingId))}
    >
      {open ? 'Ocultar datos' : 'Ver datos'}
      <Icon path={ICONS.chevron} className={`size-4 ${open ? 'rotate-180' : ''}`} />
    </button>
  );
}
