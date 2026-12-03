import { plural } from '@/shared/lib/format';
import { shortDay } from '@/features/overview/model/dates';
import { compactCop, percentText } from '../model/format';
import type { StatisticsView } from '../model/statistics';
import BarRows from './BarRows';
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
 * «Cancelaciones»: la tasa (bajar es bueno), las canceladas por origen, los reembolsos y, aparte, las reservas que
 * nunca se pagaron (vencidas o canceladas antes del pago), que no cuentan en la tasa.
 */
export default function CancellationsPanel({ cancellations }: { cancellations: StatisticsView['cancellations'] }) {
  const c = cancellations;
  const unpaid =
    c.unpaid > 0
      ? `Aparte, ${c.unpaid} ${plural(c.unpaid, 'reserva venció o se canceló', 'reservas vencieron o se cancelaron')} sin pagarse y no ${plural(c.unpaid, 'cuenta', 'cuentan')} aquí.`
      : null;
  const share = (n: number) => (c.paid > 0 ? n / c.paid : 0);
  // La barra más larga es la del origen con más cancelaciones; la parte de las pagadas va escrita.
  const largest = Math.max(c.traveler, c.departure);
  const origins = [
    { key: 'traveler', label: 'Por el viajero', spoken: 'por el viajero', count: c.traveler, fill: 'bg-heliconia' },
    { key: 'departure', label: 'Por salida cancelada', spoken: 'por salida cancelada', count: c.departure, fill: 'bg-peak' },
  ];

  return (
    <Panel title="Cancelaciones" description={c.paid > 0 ? `${c.cancelled} de ${bookings(c.paid)} pagadas` : undefined}>
      {c.rate === null ? (
        <PanelEmpty>No hay reservas pagadas en este período.</PanelEmpty>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1" data-testid="cancellation-rate">
            <span className="figure text-figure-lg font-bold">{percentText(c.rate)}</span>{' '}
            <ChangeText
              change={c.change}
              goodWhen="down"
              before={c.previousRate === null ? 'sin ventas antes' : `antes ${percentText(c.previousRate)}`}
            />
          </p>
          <BarRows
            label={`Cancelaciones por origen: ${origins.map((o) => `${o.spoken}, ${percentText(share(o.count))} (${bookings(o.count)})`).join('; ')}.`}
            rows={origins.map((o) => ({
              key: o.key,
              label: o.label,
              ratio: largest > 0 ? o.count / largest : 0,
              fill: o.fill,
              value: (
                <>
                  <b>{percentText(share(o.count))}</b> · {bookings(o.count)}
                </>
              ),
            }))}
          />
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
