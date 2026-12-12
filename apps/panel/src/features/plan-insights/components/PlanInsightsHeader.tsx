import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import PageHeader from '@/shared/ui/PageHeader';
import Stars from '@/shared/ui/Stars';
import StatusPill from '@/shared/ui/StatusPill';
import { cop, decimal1, plural } from '@/shared/lib/format';
import type { Plan } from '@/features/plans/model/plan';

/** La cabecera del plan: volver a Planes, título y estado, la línea con lugar, duración, precio y calificación, y las dos acciones del plan. */
export default function PlanInsightsHeader({ plan, onDates }: { plan: Plan; onDates: () => void }) {
  return (
    <PageHeader
      back={{ href: '#/planes', text: 'Planes' }}
      title={plan.titulo}
      beside={<StatusPill status={plan.estado} />}
      context={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <Icon path={ICONS.pin} className="size-4" />
            {plan.destino} · {plan.duracion_texto}
          </span>{' '}
          <span>
            <span className="figure text-ink">{cop(plan.precio_cop)}</span> por persona
          </span>{' '}
          {plan.reviews_count > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <Stars value={plan.rating_promedio} />
              <b className="figure text-ink">{decimal1(plan.rating_promedio)}</b>{' '}
              <span className="text-ink-3">
                ({plan.reviews_count} {plural(plan.reviews_count, 'reseña', 'reseñas')})
              </span>
            </span>
          ) : (
            <span>Sin reseñas</span>
          )}
        </span>
      }
      action={
        <>
          <button type="button" className="btn btn-secondary" onClick={onDates}>
            <Icon path={ICONS.calendar} className="size-4" />
            Fechas y cupos
          </button>
          <a href={`#/planes/editar/${plan.id}`} className="btn btn-secondary">
            <Icon path={ICONS.pencil} className="size-4" />
            Editar plan
          </a>
        </>
      }
    />
  );
}
