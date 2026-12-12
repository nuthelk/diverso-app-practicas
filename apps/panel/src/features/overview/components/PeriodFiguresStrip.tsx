import Metric from '@/shared/ui/Metric';
import type { Kpi, PayoutCard } from '../model/overview';
import NextPayoutCard from './NextPayoutCard';

/**
 * Las cifras del período: una tarjeta con las cuatro que cambian con el filtro de fecha (cada una con su variación frente
 * al período anterior y su tendencia) y, al lado, el próximo pago, que no depende de él. Las celdas de la tarjeta se
 * separan con líneas finas (el hueco deja ver el fondo de la tarjeta, que es del color de la línea).
 */
export default function PeriodFiguresStrip({ kpis, payout, busy }: { kpis: Kpi[]; payout: PayoutCard; busy: boolean }) {
  return (
    <section aria-labelledby="h-figures" data-figures="" className="grid items-stretch gap-4 xl:grid-cols-12">
      <h2 id="h-figures" className="sr-only">
        Cifras del período seleccionado
      </h2>
      <dl
        className={`card grid grid-cols-2 gap-px overflow-hidden bg-line transition-opacity sm:grid-cols-4 xl:col-span-8 ${busy ? 'opacity-60' : ''}`}
        aria-busy={busy}
      >
        {kpis.map((k) => (
          <Metric
            key={k.key}
            className="rounded-none border-0 shadow-none"
            label={k.label}
            value={k.value}
            sub={k.sub}
            delta={k.delta}
            direction={k.direction}
            trend={k.trend}
          />
        ))}
      </dl>
      <NextPayoutCard payout={payout} className="xl:col-span-4" />
    </section>
  );
}
