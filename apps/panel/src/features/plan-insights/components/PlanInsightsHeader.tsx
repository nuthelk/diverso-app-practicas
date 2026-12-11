import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import PageHeader from '@/shared/ui/PageHeader';
import StatusPill from '@/shared/ui/StatusPill';
import { cop, decimal1, plural } from '@/shared/lib/format';
import { categoryLabel, type Plan } from '@/features/plans/model/plan';
import { cardUrl } from '@/features/plans/model/photos';

/** La cabecera del plan: volver a Planes, portada, título y estado, la línea con sus datos y las dos acciones del plan. */
export default function PlanInsightsHeader({ plan, onDates }: { plan: Plan; onDates: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      {plan.fotos[0] && (
        <img src={cardUrl(plan.fotos[0])} alt="" className="h-24 w-36 shrink-0 rounded-sheet object-cover sm:h-28 sm:w-44" />
      )}
      <div className="min-w-0 flex-1 basis-[300px]">
        <PageHeader
          back={{ href: '#/planes', text: 'Planes' }}
          title={plan.titulo}
          beside={<StatusPill status={plan.estado} />}
          context={
            <>
              {plan.destino} · {categoryLabel(plan.categoria)} · {plan.duracion_texto} ·{' '}
              <span className="figure text-ink">{cop(plan.precio_cop)}</span> por persona ·{' '}
              {plan.reviews_count > 0 ? (
                <>
                  <span className="figure">{decimal1(plan.rating_promedio)}</span> de 5 · {plan.reviews_count}{' '}
                  {plural(plan.reviews_count, 'reseña', 'reseñas')}
                </>
              ) : (
                'Sin reseñas'
              )}
            </>
          }
          action={
            <>
              <a href={`#/planes/editar/${plan.id}`} className="btn btn-secondary">
                <Icon path={ICONS.edit} className="size-4" />
                Editar
              </a>
              <button type="button" className="btn btn-primary" onClick={onDates}>
                <Icon path={ICONS.calendar} className="size-4" />
                Fechas y cupos
              </button>
            </>
          }
        />
      </div>
    </div>
  );
}
