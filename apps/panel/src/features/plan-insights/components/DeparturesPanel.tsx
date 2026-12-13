import { useState } from 'react';
import Avatar from '@/shared/ui/Avatar';
import Card from '@/shared/ui/Card';
import Chips from '@/shared/ui/Chips';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Meter from '@/shared/ui/Meter';
import StatusPill from '@/shared/ui/StatusPill';
import { plural, shortDate } from '@/shared/lib/format';
import { longDay } from '@/features/overview/model/dates';
import type { Plan } from '@/features/plans/model/plan';
import { buyerMethodText } from '../model/buyers';
import { departureTimeText, type Departure } from '../model/departures';
import BuyerDetailsView from './BuyerDetailsView';
import DetailsToggle, { type BuyerDetailsState } from './DetailsToggle';

/** Cuántas salidas se listan; el resto se ve en «Fechas y cupos». */
const VISIBLE_DEPARTURES = 3;

const countOf = (n: number, one: string, other: string) => `${n} ${plural(n, one, other)}`;

/** Qué salidas muestra la tarjeta: las próximas o las que ya salieron. */
type DeparturesView = 'upcoming' | 'past';

const VIEW_OPTIONS: { value: DeparturesView; label: string }[] = [
  { value: 'upcoming', label: 'Próximas' },
  { value: 'past', label: 'Ya salieron' },
];

/**
 * Las salidas del plan: las próximas (de la más cercana a la más lejana) o, con el filtro «Ya salieron», las pasadas (de
 * la más reciente a la más vieja). De cada vista se listan las primeras, con su ocupación, el enlace a la página de la
 * salida y, desplegable, quiénes van o quiénes fueron.
 */
export default function DeparturesPanel({
  plan,
  upcoming,
  past,
  details,
  onSeeAll,
}: {
  plan: Plan;
  upcoming: Departure[];
  past: Departure[];
  details: BuyerDetailsState;
  /** «Ver todas las salidas»: dice si se pidió mirando las que ya salieron, para abrir «Fechas y cupos» ahí. */
  onSeeAll: (showingPast: boolean) => void;
}) {
  const [view, setView] = useState<DeparturesView>('upcoming');
  const showingPast = view === 'past';
  const departures = showingPast ? past : upcoming;
  const shown = departures.slice(0, VISIBLE_DEPARTURES);
  const hasMore = departures.length > shown.length;

  let description: string;
  if (showingPast) {
    description = hasMore
      ? `Las ${shown.length} más recientes de ${departures.length}`
      : countOf(departures.length, 'salida pasada', 'salidas pasadas');
  } else {
    description = hasMore
      ? `Las ${shown.length} siguientes de ${departures.length} programadas`
      : countOf(departures.length, 'salida programada', 'salidas programadas');
  }

  return (
    <Card
      title={showingPast ? 'Salidas pasadas' : 'Próximas salidas'}
      description={description}
      action={
        hasMore && (
          <button type="button" className="link text-detail" onClick={() => onSeeAll(showingPast)}>
            Ver todas las salidas
          </button>
        )
      }
      flush
    >
      <div className="px-4.5 pb-3">
        <Chips label="Qué salidas ver" size="sm" options={VIEW_OPTIONS} value={view} onChange={(next) => setView(next as DeparturesView)} />
      </div>
      {shown.length === 0 ? (
        <p className="px-4.5 pb-5 text-ink-2">
          {showingPast ? (
            <b className="text-ink">Este plan todavía no tiene salidas pasadas.</b>
          ) : (
            <>
              <b className="text-ink">Este plan no tiene salidas próximas.</b> Agrega fechas en «Fechas y cupos» para poder vender.
            </>
          )}
        </p>
      ) : (
        <ul>
          {shown.map((d) => (
            <DepartureItem key={d.date.id} plan={plan} departure={d} departed={showingPast} details={details} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function DepartureItem({
  plan,
  departure: d,
  departed,
  details,
}: {
  plan: Plan;
  departure: Departure;
  /** La salida ya partió: se habla de quiénes fueron, no de quiénes van. */
  departed: boolean;
  details: BuyerDetailsState;
}) {
  const [open, setOpen] = useState(false);
  const total = d.date.cupo_total;
  const listId = `departure-${d.date.id}`;
  const day = longDay(d.date.fecha);
  const date = shortDate(d.date.fecha);
  const weekday = day.slice(0, 3).toLowerCase();
  const breakdown = [
    // De una que ya salió las reservas pagadas están completadas, no «confirmadas».
    d.paidSeats > 0 && countOf(d.paidSeats, departed ? 'pagado' : 'confirmado', departed ? 'pagados' : 'confirmados'),
    d.pendingSeats > 0 && `${d.pendingSeats} por pagar`,
  ].filter(Boolean);

  return (
    <li className="border-t border-line px-4.5 py-3">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="w-12 shrink-0 rounded-block border border-line bg-surface-2 py-1 text-center leading-tight"
        >
          <small className="block text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{weekday}</small>
          <b className="figure block text-section">{Number(d.date.fecha.slice(8))}</b>
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-detail font-semibold">
            <a href={`#/salidas/${d.date.id}`} className="block truncate hover:underline" aria-label={`Abrir salida del ${day}`}>
              {day}
            </a>
          </h3>{' '}
          <p className="figure text-note text-ink-3">
            {departureTimeText(plan.hora_salida)} · {countOf(d.buyers.length, 'reserva', 'reservas')}
          </p>
        </div>
        <div className="w-32 shrink-0">
          <p className="mb-1 flex items-baseline justify-between gap-2 text-note text-ink-3">
            <span>
              <b className="figure text-ink">
                {d.reserved} de {total}
              </b>{' '}
              ocupados
            </span>{' '}
            <span>{d.free === 0 ? 'Lleno' : countOf(d.free, 'libre', 'libres')}</span>
          </p>
          <Meter value={d.reserved} max={total} label={`${d.reserved} de ${total} cupos ocupados`} />
        </div>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 pl-15">
        <p className="text-note text-ink-3">{breakdown.join(' · ')}</p>{' '}
        <button
          type="button"
          className="btn btn-text btn-sm -mr-2"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Ocultar lista' : departed ? 'Ver quiénes fueron' : 'Ver quiénes van'}
          <Icon path={ICONS.chevron} className={`size-4 ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (
        <div id={listId} className="mt-2">
          {d.buyers.length === 0 ? (
            <p className="rounded-block bg-sunken px-3.5 py-3 text-detail text-ink-2">
              {departed ? (
                <b className="text-ink">Nadie reservó esta salida.</b>
              ) : (
                <>
                  <b className="text-ink">Todavía nadie reserva esta salida.</b> Los {total} cupos siguen libres.
                </>
              )}
            </p>
          ) : (
            <ul aria-label={`${departed ? 'Quiénes fueron' : 'Quiénes van'} el ${date}`} className="grid gap-2">
              {d.buyers.map((b) => {
                const showing = details.entries[b.bookingId];
                return (
                  <li key={b.bookingId} className="rounded-block border border-line bg-surface-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                      <span aria-hidden="true">
                        <Avatar initials={b.shortName} size={30} tone="auto" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-detail font-semibold">{b.shortName}</span>
                        <span className="figure block text-note text-ink-3">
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
