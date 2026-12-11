import Card from '@/shared/ui/Card';
import Icon from '@/shared/ui/Icon';
import Meter from '@/shared/ui/Meter';
import Stars from '@/shared/ui/Stars';
import { ICONS } from '@/shared/ui/icons';
import { decimal1, plural } from '@/shared/lib/format';
import type { ReviewsSummary } from '../model/summary';

/**
 * La calificación general de la agencia: el promedio grande con sus estrellas, cuántas reseñas de cada calificación (5 a 1)
 * y el promedio de cada plan con reseñas.
 */
export default function ReviewsSummaryCard({ summary }: { summary: ReviewsSummary }) {
  const { average, total } = summary;

  return (
    <Card title="Calificación general">
      <div className="grid gap-4.5">
        <div className="flex items-center gap-4">
          <p className="figure text-[56px] leading-none font-medium tracking-tight">{average === null ? '—' : decimal1(average)}</p>
          <div className="flex flex-col gap-1">
            {average !== null && <Stars value={average} className="[&_svg]:size-4" />}
            <p className="text-detail text-ink-2">
              {total} {plural(total, 'reseña', 'reseñas')}
            </p>
          </div>
        </div>

        <ul aria-label="Reseñas por calificación" className="grid gap-2">
          {summary.distribution.map((row) => (
            <li key={row.stars} className="grid grid-cols-[34px_minmax(0,1fr)_30px] items-center gap-2.5 text-detail">
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                {row.stars}
                <Icon path={ICONS.star} className="size-3.25 fill-star stroke-star" />
                <span className="sr-only"> estrellas</span>
              </span>
              <Meter value={row.count} max={total} label={`${row.stars} estrellas: ${row.count} de ${total} reseñas`} />
              <span className="text-right text-ink-2 tabular-nums">{row.count}</span>
            </li>
          ))}
        </ul>

        {summary.plans.length > 0 && (
          <>
            <hr className="border-line" />
            <div>
              <h3 className="section-title mb-2">Promedio por plan</h3>
              <ul>
                {summary.plans.map((plan) => (
                  <li key={plan.title} className="flex items-center gap-2.5 border-t border-line py-2 text-detail first:border-t-0 first:pt-0">
                    <span className="min-w-0 flex-1 truncate">{plan.title}</span>
                    <Stars value={plan.average} />
                    <b className="figure text-body font-semibold">{decimal1(plan.average)}</b>
                    <span className="min-w-6.5 text-right text-note text-ink-3 tabular-nums">
                      <span className="sr-only">de </span>
                      {plan.count}
                      <span className="sr-only"> {plural(plan.count, 'reseña', 'reseñas')}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
