import { plural } from '@/shared/lib/format';
import { percentText } from '../model/format';
import type { StatisticsView } from '../model/statistics';
import Panel, { PanelEmpty } from './Panel';

const bookings = (n: number) => `${n} ${plural(n, 'reserva', 'reservas')}`;

/** Los cinco colores de las gráficas (`c1`…`c5`): nombres completos para que Tailwind los vea; el sexto método vuelve al primero. */
const SWATCHES = ['bg-c1', 'bg-c2', 'bg-c3', 'bg-c4', 'bg-c5'];
const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)'];

/** El degradado cónico de la dona: cada método ocupa su parte, en orden. */
function donutGradient(shares: StatisticsView['methods']['shares']): string {
  let start = 0;
  const slices = shares.map((s, i) => {
    const from = start;
    start += s.share * 100;
    return `${COLORS[i % COLORS.length]} ${from.toFixed(2)}% ${start.toFixed(2)}%`;
  });
  return `conic-gradient(${slices.join(', ')})`;
}

/** «Métodos de pago»: una dona con la parte de las reservas pagadas del período que usó cada método, y su leyenda. */
export default function PaymentMethodsPanel({ methods, className = '' }: { methods: StatisticsView['methods']; className?: string }) {
  const { shares, paid, wallets } = methods;
  return (
    <Panel title="Métodos de pago" description={paid > 0 ? `Cómo se pagaron las ${bookings(paid)} del período` : undefined} className={className}>
      {paid === 0 ? (
        <PanelEmpty>No hay reservas pagadas en este período.</PanelEmpty>
      ) : (
        <>
          <div className="flex items-center gap-5">
            <div
              role="img"
              aria-label={`Métodos de pago de las ${bookings(paid)} pagadas: ${shares
                .map((s) => `${s.label}, ${percentText(s.share)} (${bookings(s.count)})`)
                .join('; ')}.`}
              className="grid size-33 shrink-0 place-items-center rounded-full"
              style={{ background: donutGradient(shares) }}
            >
              <div className="grid size-23 place-items-center rounded-full bg-surface text-center leading-tight">
                <div>
                  <b className="figure block text-section">{paid}</b>{' '}
                  <small className="text-note text-ink-3">{plural(paid, 'reserva', 'reservas')}</small>
                </div>
              </div>
            </div>
            <ul className="grid min-w-0 flex-1 gap-2.5 text-detail">
              {shares.map((s, i) => (
                <li key={s.method ?? 'none'} className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                  <i aria-hidden="true" className={`size-2.5 rounded-[3px] border border-line-strong ${SWATCHES[i % SWATCHES.length]}`}></i>
                  <span className="truncate">{s.label}</span>{' '}
                  <span className="figure text-ink-2">
                    <b className="text-ink">{percentText(s.share)}</b> · {s.count}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          {wallets > 0 && (
            <p className="text-detail text-ink-2">{`Nequi y Daviplata, las billeteras del celular, suman el ${percentText(wallets)} de las reservas.`}</p>
          )}
        </>
      )}
    </Panel>
  );
}
