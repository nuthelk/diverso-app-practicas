import { useState } from 'react';
import Avatar from '@/shared/ui/Avatar';
import Card from '@/shared/ui/Card';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import StatusPill from '@/shared/ui/StatusPill';
import { cop, plural, shortDate } from '@/shared/lib/format';
import { buyerFigures, buyerMethodText, isPaid, type PlanBuyer } from '../model/buyers';
import { pageOf } from '../model/pager';
import BuyerDetailsView from './BuyerDetailsView';
import DetailsToggle, { type BuyerDetailsState } from './DetailsToggle';

/** Cuántas reservas lleva cada página de la tabla. */
const PAGE_SIZE = 7;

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

const reservations = (n: number) => `${n} ${plural(n, 'reserva', 'reservas')}`;

/**
 * «Compradores»: una fila por reserva del período, con el nombre corto y siete por página; «Ver datos» solo en las pagadas.
 * Quien lo usa le pone `key` con el período para que un cambio de período vuelva a la primera página.
 */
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
  const [requested, setRequested] = useState(1);
  const figures = buyerFigures(buyers);
  const shown = pageOf(buyers, requested, PAGE_SIZE);

  function cell(b: PlanBuyer, column: Column) {
    switch (column.key) {
      case 'buyer':
        return (
          <span className="inline-flex items-center gap-2.5">
            <span aria-hidden="true">
              <Avatar initials={b.shortName} size={30} tone="auto" />
            </span>
            <span className="grid">
              <span className="font-semibold">{b.shortName}</span>{' '}
              <span className="figure text-detail font-normal text-ink-3">{b.code}</span>
            </span>
          </span>
        );
      case 'date':
        return <span className="figure whitespace-nowrap">{shortDate(b.date)}</span>;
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
      description="Reservas del período, primero el viaje más reciente"
      action={<span className="figure rounded-pill bg-sunken px-2 py-0.5 text-note font-semibold text-ink-3">{buyers.length}</span>}
      flush
    >
      <DataTable<PlanBuyer>
        caption={`Compradores del plan ${planTitle}: ${reservations(buyers.length)}`}
        columns={COLUMNS}
        rows={shown.rows}
        rowKey={(b) => b.bookingId}
        cell={cell}
        detail={(b) => {
          const entry = details.entries[b.bookingId];
          return entry && <BuyerDetailsView buyer={b} place="table" entry={entry} onRetry={() => details.show(b.bookingId)} />;
        }}
        empty={hasBuyers ? 'No hay reservas hechas en este período.' : 'Este plan todavía no tiene compradores.'}
      />
      {buyers.length > 0 && (
        <>
          <p className="border-t border-line px-4.5 py-3 text-detail text-ink-3">
            Suman las pagadas (confirmadas y completadas):{' '}
            <b className="figure text-ink">
              {reservations(figures.bookings)} · {figures.travelers} {plural(figures.travelers, 'viajero', 'viajeros')} · {cop(figures.gross)}
            </b>
            . Las pendientes de pago y las canceladas no cuentan. «Ver datos» está en las reservas confirmadas y en las
            completadas hasta 30 días después del viaje.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4.5 py-2.5 text-detail text-ink-3">
            <span>
              {shown.from}–{shown.to} de {reservations(shown.total)}
            </span>{' '}
            {shown.pages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="icon-button size-8"
                  aria-label="Página anterior"
                  disabled={shown.page === 1}
                  onClick={() => setRequested(shown.page - 1)}
                >
                  <Icon path={ICONS['chevron-left']} className="size-4" />
                </button>{' '}
                <span>
                  Página {shown.page} de {shown.pages}
                </span>{' '}
                <button
                  type="button"
                  className="icon-button size-8"
                  aria-label="Página siguiente"
                  disabled={shown.page === shown.pages}
                  onClick={() => setRequested(shown.page + 1)}
                >
                  <Icon path={ICONS['chevron-right']} className="size-4" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
