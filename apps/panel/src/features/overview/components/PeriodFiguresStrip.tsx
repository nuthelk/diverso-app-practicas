import MetricsStrip from '@/shared/ui/MetricsStrip';
import Metric from '@/shared/ui/Metric';
import type { Kpi } from '../model/overview';

/**
 * Las cifras del período en una franja: cuatro cambian con el filtro de fecha y la quinta, el próximo pago, no depende
 * de él. `Metric` no admite un enlace en su aclaración: la quinta lleva su propia celda, con el mismo formato.
 */
export default function PeriodFiguresStrip({
  kpis,
  payout,
}: {
  kpis: Kpi[];
  payout: { label: string; value: string; sub: string };
}) {
  return (
    <section aria-labelledby="h-cifras" data-cifras="">
      <h2 id="h-cifras" className="sr-only">
        Cifras del período seleccionado
      </h2>
      <MetricsStrip>
        {kpis.map((k) => (
          <Metric key={k.key} label={k.label} value={k.value} sub={k.sub} tone={k.tone} primary={k.primary} />
        ))}
        <div className="tarjeta px-4 py-4 sm:px-5">
          <dt className="text-detalle font-bold text-tinta-2">{payout.label}</dt>
          <dd className="mt-1">
            <span className="cifra block text-seccion font-bold [overflow-wrap:anywhere] sm:text-pagina">{payout.value}</span>
            <span className="mt-0.5 block text-detalle text-tinta-2">
              {payout.sub} ·{' '}
              <a className="enlace" href="#/liquidaciones">
                Ver liquidaciones
              </a>
            </span>
          </dd>
        </div>
      </MetricsStrip>
    </section>
  );
}
