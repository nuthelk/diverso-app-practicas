import { Fragment } from 'react';
import { plural } from '@/shared/lib/format';
import { shortDay } from '@/features/overview/model/dates';
import { compactCop, percentText } from '../model/format';
import type { StatisticsView } from '../model/statistics';
import ChangeText from './ChangeText';
import Panel, { PanelEmpty } from './Panel';

/** Cuántas salidas canceladas se nombran; el resto va como «y N más». */
const MAX_DEPARTURES = 3;

const bookings = (n: number) => `${n} ${plural(n, 'reserva', 'reservas')}`;

/** «Reembolsos: $500 mil · 1 aprobado, 2 pendientes.» o «Sin reembolsos.» */
function refundsLine({ total, approved, pending, rejected }: StatisticsView['cancellations']['refunds']): string {
  const parts = [
    approved > 0 && `${approved} ${plural(approved, 'aprobado', 'aprobados')}`,
    pending > 0 && `${pending} ${plural(pending, 'pendiente', 'pendientes')}`,
    rejected > 0 && `${rejected} ${plural(rejected, 'rechazado', 'rechazados')}`,
  ].filter(Boolean);
  return parts.length ? `Reembolsos: ${compactCop(total)} · ${parts.join(', ')}.` : 'Sin reembolsos.';
}

/**
 * «Salidas canceladas: Río Claro, dom 13 sep; Guatapé, sáb 3 oct y 2 más.» Cada salida lleva una coma por dentro: se
 * separan con «;» (no con `joinNames`).
 */
function departuresLine(list: { planTitle: string; date: string }[]): string {
  const named = list.slice(0, MAX_DEPARTURES).map((d) => `${d.planTitle}, ${shortDay(d.date)}`);
  const rest = list.length - named.length;
  const head = `${plural(list.length, 'Salida cancelada', 'Salidas canceladas')}: `;
  return rest > 0 ? `${head}${named.join('; ')} y ${rest} más.` : `${head}${named.length > 1 ? `${named.slice(0, -1).join('; ')} y ${named.at(-1)}` : named[0]}.`;
}

/**
 * «Cancelaciones»: la tasa (bajar es bueno), cuántas fueron de cada plan y por qué origen, los reembolsos y, aparte, las
 * reservas que nunca se pagaron (vencidas o canceladas antes del pago), que no cuentan en la tasa.
 */
export default function CancellationsPanel({
  cancellations,
  className = '',
}: {
  cancellations: StatisticsView['cancellations'];
  className?: string;
}) {
  const c = cancellations;
  const unpaid =
    c.unpaid > 0
      ? `Aparte, ${c.unpaid} ${plural(c.unpaid, 'reserva venció o se canceló', 'reservas vencieron o se cancelaron')} sin pagarse y no ${plural(c.unpaid, 'cuenta', 'cuentan')} aquí.`
      : null;
  const share = (n: number) => (c.paid > 0 ? n / c.paid : 0);
  const origins = [
    { key: 'traveler', label: 'Por el viajero', count: c.traveler },
    { key: 'departure', label: 'Por salida cancelada', count: c.departure },
  ];

  return (
    <Panel title="Cancelaciones" description={c.paid > 0 ? `${c.cancelled} de ${bookings(c.paid)} pagadas` : undefined} className={className}>
      {c.rate === null ? (
        <PanelEmpty>No hay reservas pagadas en este período.</PanelEmpty>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1" data-testid="cancellation-rate">
            <span className="figure text-[40px] leading-[1.1]">{percentText(c.rate)}</span>{' '}
            <ChangeText
              change={c.change}
              goodWhen="down"
              before={c.previousRate === null ? 'sin ventas antes' : `antes ${percentText(c.previousRate)}`}
            />
          </p>
          {c.cancelled === 0 ? (
            <p className="text-detail text-ink-2">Ninguna reserva pagada se canceló.</p>
          ) : (
            <>
              <section aria-label="Cancelaciones por plan">
                <h3 className="section-label mb-1.5">Por plan</h3>{' '}
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-detail">
                  {c.byPlan.map((p) => (
                    <Fragment key={p.title}>
                      <dt className="min-w-0 truncate text-ink-2">{p.title}</dt>{' '}
                      <dd className="figure font-semibold">{p.count}</dd>{' '}
                    </Fragment>
                  ))}
                </dl>
              </section>
              <section aria-label="Cancelaciones por origen">
                <h3 className="section-label mb-1.5">Por origen</h3>{' '}
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-detail">
                  {origins.map((o) => (
                    <Fragment key={o.key}>
                      <dt className="min-w-0 truncate text-ink-2">{o.label}</dt>{' '}
                      <dd className="figure">
                        <b>{percentText(share(o.count))}</b> · {bookings(o.count)}
                      </dd>{' '}
                    </Fragment>
                  ))}
                </dl>
              </section>
            </>
          )}
        </>
      )}
      {(c.cancelledDepartures.length > 0 || c.cancelled > 0 || unpaid) && (
        <ul className="grid gap-1.5 text-detail text-ink-2">
          {c.cancelledDepartures.length > 0 && <li>{departuresLine(c.cancelledDepartures)}</li>}
          {c.cancelled > 0 && <li>{refundsLine(c.refunds)}</li>}
          {unpaid && <li>{unpaid}</li>}
        </ul>
      )}
    </Panel>
  );
}
