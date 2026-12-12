import { useId } from 'react';
import Metric from '@/shared/ui/Metric';
import MetricsStrip from '@/shared/ui/MetricsStrip';
import { deltaAmount } from '../model/comparison';
import type { KeyFigure } from '../model/statistics';

/**
 * Las cinco cifras clave del período en la franja de `MetricsStrip`: valor, cambio frente al período anterior (con
 * flecha y «Subió» o «Bajó» para el lector de pantalla), lo de antes y su línea de tendencia.
 */
export default function KeyFigures({ figures }: { figures: KeyFigure[] }) {
  const id = useId();
  return (
    <section aria-labelledby={id} data-figures="">
      <h2 id={id} className="sr-only">
        Cifras clave del período
      </h2>
      <MetricsStrip>
        {figures.map((f) => {
          const delta = deltaAmount(f.change);
          return (
            <Metric
              key={f.key}
              label={f.label}
              value={f.value}
              delta={delta ?? undefined}
              direction={f.change.trend === 'down' ? 'down' : 'up'}
              // Sin flecha que mostrar (no cambió o no hay con qué comparar), se dice con palabras.
              sub={delta ? f.sub : `${f.change.trend === 'flat' ? 'Sin cambio' : 'Sin comparación'} · ${f.sub}`}
              trend={f.series}
            />
          );
        })}
      </MetricsStrip>
    </section>
  );
}
