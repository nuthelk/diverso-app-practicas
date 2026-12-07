import Avatar from '@/shared/ui/Avatar';
import Card from '@/shared/ui/Card';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import StatusPill from '@/shared/ui/StatusPill';
import { cop, plural, shortDate } from '@/shared/lib/format';
import { buyerFigures, buyerMethodText, isPaid, type PlanBuyer } from '../model/buyers';
import BuyerDetailsView from './BuyerDetailsView';
import DetailsToggle, { type BuyerDetailsState } from './DetailsToggle';

// Seis columnas para caber en la columna principal junto a los paneles (a 1440 px mide ~810 px): el código va bajo
// el comprador y el medio de pago bajo el monto.
const COLUMNS: Column[] = [
  { key: 'buyer', title: 'Comprador', primary: true },
  { key: 'date', title: 'Fecha del viaje' },
  { key: 'pax', title: 'Personas', num: true },
  { key: 'amount', title: 'Monto', num: true },
  { key: 'status', title: 'Estado' },
  { key: 'details', title: 'Datos' },
];

/** «Compradores»: una fila por reserva del período, con el nombre corto; «Ver datos» solo en las pagadas. */
export default function BuyersTable({
  planTitle,
  buyers,
  hasBuyers,
  details,
}: {
  planTitle: string;
  /** Las reservas del período, como llegan (el viaje más reciente primero). */
  buyers: PlanBuyer[];
  /** El plan tiene reservas en algún período: para explicar por qué la tabla está vacía. */
  hasBuyers: boolean;
  details: BuyerDetailsState;
}) {
  const figures = buyerFigures(buyers);

  function cell(b: PlanBuyer, column: Column) {
    switch (column.key) {
      case 'buyer':
        return (
          <span className="inline-flex items-center gap-2.5">
            <span aria-hidden="true">
              <Avatar initials={b.shortName} size={30} />
            </span>
            <span className="grid">
              <span>{b.shortName}</span>{' '}
              <span className="figure text-detail text-ink-2">{b.code}</span>
            </span>
          </span>
        );
      case 'date':
        return <span className="figure">{shortDate(b.date)}</span>;
      case 'pax':
        return b.pax;
      case 'amount':
        return (
          <span className="inline-grid justify-items-end">
            {b.status === 'cancelada' ? (
              <span className="text-ink-2 line-through">
                <span className="sr-only">Sin cobrar: </span>
                {cop(b.amount)}
              </span>
            ) : (
              <span>{cop(b.amount)}</span>
            )}{' '}
            <span className={`text-detail ${isPaid(b) ? 'text-ink' : 'text-ink-2'}`}>{buyerMethodText(b)}</span>
          </span>
        );
      case 'status':
        return <StatusPill status={b.status} />;
      default:
        return b.detailsAvailable ? (
          <DetailsToggle buyer={b} place="table" details={details} />
        ) : (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">Datos no disponibles</span>
          </>
        );
    }
  }

  return (
    <Card
      title="Compradores"
      description="Todas las reservas del período, primero el viaje más reciente · el nombre corto es lo único visible hasta que pidas los datos"
      flush
    >
      <DataTable<PlanBuyer>
        caption={`Compradores del plan ${planTitle}: ${buyers.length} ${plural(buyers.length, 'reserva', 'reservas')}`}
        columns={COLUMNS}
        rows={buyers}
        rowKey={(b) => b.bookingId}
        cell={cell}
        detail={(b) => {
          const entry = details.entries[b.bookingId];
          return entry && <BuyerDetailsView buyer={b} place="table" entry={entry} onRetry={() => details.show(b.bookingId)} />;
        }}
        empty={hasBuyers ? 'No hay reservas hechas en este período.' : 'Este plan todavía no tiene compradores.'}
      />
      {buyers.length > 0 && (
        <p className="border-t border-line px-5 py-3 text-detail text-ink-2">
          Suman las pagadas (confirmadas y completadas):{' '}
          <b className="figure text-ink">
            {figures.bookings} {plural(figures.bookings, 'reserva', 'reservas')} · {figures.travelers}{' '}
            {plural(figures.travelers, 'viajero', 'viajeros')} · {cop(figures.gross)}
          </b>
          . Las pendientes de pago y las canceladas no cuentan. «Ver datos» está en las reservas confirmadas y en las
          completadas hasta 30 días después del viaje.
        </p>
      )}
    </Card>
  );
}
