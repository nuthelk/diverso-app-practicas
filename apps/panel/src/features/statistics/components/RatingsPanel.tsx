import { decimal1, plural } from '@/shared/lib/format';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Meter from '@/shared/ui/Meter';
import Stars from '@/shared/ui/Stars';
import type { StatisticsView } from '../model/statistics';
import ChangeText from './ChangeText';
import Panel, { PanelEmpty } from './Panel';

const stars = (n: number) => `${n} ${plural(n, 'estrella', 'estrellas')}`;

/** «Calificaciones»: el promedio (de 1 a 5) contra el período anterior, cuántas reseñas de cada estrella y el mejor plan. */
export default function RatingsPanel({ ratings, className = '' }: { ratings: StatisticsView['ratings']; className?: string }) {
  const { count, average, histogram, best, change, previousAverage } = ratings;
  return (
    <Panel
      title="Calificaciones"
      description={count > 0 ? `${count} ${plural(count, 'reseña', 'reseñas')} de viajeros, escritas en el período` : undefined}
      className={className}
    >
      {average === null ? (
        <PanelEmpty>No hay reseñas de este período.</PanelEmpty>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1" data-testid="rating-average">
              <span className="figure text-[40px] leading-[1.1]">
                {decimal1(average)}
                <span className="text-lead font-normal text-ink-3"> de 5</span>
              </span>{' '}
              <ChangeText change={change} before={previousAverage === null ? 'sin reseñas antes' : `antes ${decimal1(previousAverage)}`} />
            </p>
            <Stars value={average} />
          </div>
          {/* Cada fila es una barra con su nombre («5 estrellas: 40 reseñas»); la estrella y el conteo son solo visuales. */}
          <ul className="grid gap-2" aria-label="Reseñas por calificación">
            {histogram.map((h) => (
              <li key={h.stars} className="grid grid-cols-[2rem_1fr_1.75rem] items-center gap-2.5 text-detail text-ink-2">
                <span aria-hidden="true" className="inline-flex items-center gap-0.5">
                  {h.stars}
                  <Icon path={ICONS.star} className="size-3 fill-current text-star" />
                </span>
                <Meter value={h.count} max={count} label={`${stars(h.stars)}: ${h.count} ${plural(h.count, 'reseña', 'reseñas')}`} />
                <b aria-hidden="true" className="text-right font-semibold tabular-nums text-ink">
                  {h.count}
                </b>
              </li>
            ))}
          </ul>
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
