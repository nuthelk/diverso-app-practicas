import { useState } from 'react';
import Avatar from '@/shared/ui/Avatar';
import Card from '@/shared/ui/Card';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import StatusPill from '@/shared/ui/StatusPill';
import { plural, shortDate } from '@/shared/lib/format';
import type { Plan } from '@/features/plans/model/plan';
import { buyerMethodText } from '../model/buyers';
import { departureTimeText, type Departure } from '../model/departures';
import BuyerDetailsView from './BuyerDetailsView';
import DetailsToggle, { type BuyerDetailsState } from './DetailsToggle';

/** Cuántas salidas se listan; el resto se ve en «Fechas y cupos». */
const VISIBLE_DEPARTURES = 3;

const countOf = (n: number, one: string, other: string) => `${n} ${plural(n, one, other)}`;

/** «Próximas salidas»: las primeras salidas con su ocupación y, desplegable, quiénes van en cada una. */
export default function DeparturesPanel({
  plan,
  departures,
  details,
  onSeeAll,
}: {
  plan: Plan;
  departures: Departure[];
  details: BuyerDetailsState;
  onSeeAll: () => void;
}) {
  const shown = departures.slice(0, VISIBLE_DEPARTURES);
  return (
    <Card
      title="Próximas salidas"
      description={
        departures.length > shown.length
          ? `Las ${shown.length} siguientes de ${departures.length} programadas`
          : countOf(departures.length, 'salida programada', 'salidas programadas')
      }
      flush
    >
      {shown.length === 0 ? (
        <p className="px-5 py-8 text-ink-2">
          <b className="text-ink">Este plan no tiene salidas próximas.</b> Agrega fechas en «Fechas y cupos» para poder vender.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((d, i) => (
            <DepartureItem key={d.date.id} plan={plan} departure={d} next={i === 0} details={details} />
          ))}
        </ul>
      )}
      {departures.length > shown.length && (
        <div className="border-t border-line px-5 py-2">
          <button type="button" className="btn btn-text -ml-3" onClick={onSeeAll}>
            Ver todas las salidas
            <Icon path={ICONS.arrow} className="size-4" />
          </button>
        </div>
      )}
    </Card>
  );
}

function DepartureItem({ plan, departure: d, next, details }: { plan: Plan; departure: Departure; next: boolean; details: BuyerDetailsState }) {
  const [open, setOpen] = useState(false);
  const total = d.date.cupo_total;
  const share = (n: number) => `${total > 0 ? Math.min(100, (n / total) * 100) : 0}%`;
  const listId = `departure-${d.date.id}`;
  const date = shortDate(d.date.fecha);
  const parts = [
    d.paidSeats > 0 && countOf(d.paidSeats, 'confirmado', 'confirmados'),
    d.pendingSeats > 0 && `${d.pendingSeats} por pagar`,
    countOf(d.free, 'libre', 'libres'),
  ].filter(Boolean);

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="w-36 shrink-0">
          <h3 className="figure font-bold">{date}</h3>
          <span className="figure text-detail text-ink-2">{departureTimeText(plan.hora_salida)}</span>
        </div>
        <div className="min-w-[220px] flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-detail">
            <span>
              <b className="figure">
                {d.reserved} de {total}
              </b>{' '}
              ocupados
            </span>
            {next && <span className="pill pill-neutral">Próxima salida</span>}
          </div>
          <div
            role="img"
            aria-label={`${countOf(d.paidSeats, 'cupo confirmado', 'cupos confirmados')} y ${d.pendingSeats} por pagar, de ${total}`}
            className="mt-1.5 flex h-2 overflow-hidden rounded-pill border border-edge bg-sunken"
          >
            <i className="block h-full bg-primary" style={{ width: share(d.paidSeats) }}></i>
            <i className="block h-full bg-star" style={{ width: share(d.pendingSeats) }}></i>
          </div>
          <p className="mt-1 text-detail text-ink-2">{parts.join(' · ')}</p>
        </div>
        <p className="text-center text-detail text-ink-2">
          <span className="figure block text-section font-bold text-ink">{d.buyers.length}</span>{' '}
          {plural(d.buyers.length, 'reserva', 'reservas')}
        </p>
        <a href={`#/salidas/${d.date.id}`} className="btn btn-secondary btn-sm" aria-label={`Abrir salida del ${date}`}>
          Abrir salida
        </a>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Ocultar lista' : 'Ver quiénes van'}
          <Icon path={ICONS.chevron} className={`size-4 ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (
        <div id={listId} className="mt-4">
          {d.buyers.length === 0 ? (
            <p className="rounded-card bg-sunken px-4 py-3 text-detail text-ink-2">
              <b className="text-ink">Todavía nadie reserva esta salida.</b> Los {total} cupos siguen libres.
            </p>
          ) : (
            <ul aria-label={`Quiénes van el ${date}`} className="grid gap-2">
              {d.buyers.map((b) => {
                const showing = details.entries[b.bookingId];
                return (
                  <li key={b.bookingId} className="rounded-field border border-line bg-sunken/60">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
                      <span aria-hidden="true">
                        <Avatar initials={b.shortName} size={32} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{b.shortName}</span>
                        <span className="figure block text-detail text-ink-2">
                          {b.code} · {buyerMethodText(b)}
                        </span>
                      </span>
                      <span className="text-detail">{countOf(b.pax, 'persona', 'personas')}</span>
                      <StatusPill status={b.status} />
                      {b.detailsAvailable && <DetailsToggle buyer={b} place="departure" details={details} />}
                    </div>
                    {showing && (
                      <div className="px-3 pb-3">
                        <BuyerDetailsView buyer={b} place="departure" entry={showing} onRetry={() => details.show(b.bookingId)} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}
