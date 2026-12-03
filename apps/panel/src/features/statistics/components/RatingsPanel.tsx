import { decimal1, plural } from '@/shared/lib/format';
import type { StatisticsView } from '../model/statistics';
import BarRows from './BarRows';
import ChangeText from './ChangeText';
import Panel, { PanelEmpty } from './Panel';

const stars = (n: number) => `${n} ${plural(n, 'estrella', 'estrellas')}`;

/** «Calificaciones»: el promedio (de 1 a 5) contra el período anterior, cuántas reseñas de cada estrella y el mejor plan. */
export default function RatingsPanel({ ratings }: { ratings: StatisticsView['ratings'] }) {
  const { count, average, histogram, best, change, previousAverage } = ratings;
  // La barra más larga es la de la calificación más frecuente; cuántas reseñas tiene cada una va escrito.
  const largest = Math.max(0, ...histogram.map((h) => h.count));
  return (
    <Panel
      title="Calificaciones"
      description={count > 0 ? `${count} ${plural(count, 'reseña', 'reseñas')} de viajeros, escritas en el período` : undefined}
    >
      {average === null ? (
        <PanelEmpty>No hay reseñas de este período.</PanelEmpty>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1" data-testid="rating-average">
            <span className="figure text-figure-lg font-bold">
              {decimal1(average)}
              <span className="text-lead font-semibold text-ink-2"> de 5</span>
            </span>{' '}
            <ChangeText change={change} before={previousAverage === null ? 'sin reseñas antes' : `antes ${decimal1(previousAverage)}`} />
          </p>
          <BarRows
            label={`Reseñas por calificación: ${histogram.map((h) => `${stars(h.stars)}, ${h.count}`).join('; ')}.`}
            rows={histogram.map((h) => ({ key: String(h.stars), label: stars(h.stars), ratio: largest > 0 ? h.count / largest : 0, value: <b>{h.count}</b> }))}
          />
          {best && (
            <p className="text-detail text-ink-2">
              Mejor calificado:{' '}
              <strong className="text-ink">
                {best.title} ({decimal1(best.average)})
              </strong>
              .
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
