import { useId } from 'react';
import MetricsStrip from '@/shared/ui/MetricsStrip';
import type { KeyFigure } from '../model/statistics';
import ChangeText from './ChangeText';

/**
 * Las cinco cifras clave del período en la franja del Resumen (`MetricsStrip`): valor, cambio frente al período
 * anterior y una aclaración. `Metric` no admite el cambio: cada celda lleva su propio marcado, con el mismo formato.
 */
export default function KeyFigures({ figures }: { figures: KeyFigure[] }) {
  const id = useId();
  return (
    <section aria-labelledby={id} data-figures="">
      <h2 id={id} className="sr-only">
        Cifras clave del período
      </h2>
      <MetricsStrip>
        {figures.map((f) => (
          <div key={f.key} className="card px-4 py-4 sm:px-5">
            <dt className="text-detail font-bold text-ink-2">{f.label}</dt>{' '}
            <dd className="mt-1">
              <span className="figure block text-section font-bold [overflow-wrap:anywhere] sm:text-page 2xl:text-figure-lg" data-value="">
                {f.value}
              </span>{' '}
              <ChangeText change={f.change} before={f.before} className="mt-2" />{' '}
              <span className="mt-1 block text-note text-ink-3" data-note="">
                {f.note}
              </span>
            </dd>
          </div>
        ))}
      </MetricsStrip>
    </section>
  );
}
