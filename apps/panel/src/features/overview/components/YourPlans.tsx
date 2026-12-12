import DataTable, { type Column } from '@/shared/ui/DataTable';
import Icon from '@/shared/ui/Icon';
import Stars from '@/shared/ui/Stars';
import { ICONS } from '@/shared/ui/icons';
import { cop, decimal1 } from '@/shared/lib/format';
import { cardUrl } from '@/features/plans/model/photos';
import { shortDay } from '../model/dates';
import type { PlanRow } from '../model/your-plans';

const COLUMNS: Column[] = [
  { key: 'plan', title: 'Plan', primary: true },
  { key: 'price', title: 'Precio', num: true },
  { key: 'next', title: 'Próxima salida' },
  { key: 'travelers', title: 'Viajeros del período', num: true },
  { key: 'rating', title: 'Calificación' },
  { key: 'published', title: 'Publicado' },
];

function PlanCell({ plan }: { plan: PlanRow }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      {plan.photo ? (
        <img src={cardUrl(plan.photo)} alt="" className="size-11 shrink-0 rounded-field object-cover" loading="lazy" />
      ) : (
        <span className="grid size-11 shrink-0 place-items-center rounded-field bg-sunken text-ink-3" aria-hidden="true">
          <Icon path={ICONS.mountain} className="size-5" />
        </span>
      )}
      <span className="min-w-0">
        <a href={`#/planes/${plan.id}`} className="block font-semibold underline-offset-3 hover:underline">
          {plan.title}
        </a>{' '}
        <small className="block text-note font-normal text-ink-3">
          {plan.place} · {plan.duration}
        </small>
      </span>
    </span>
  );
}

function cell(plan: PlanRow, column: Column) {
  switch (column.key) {
    case 'plan':
      return <PlanCell plan={plan} />;
    case 'price':
      return <span className="figure">{cop(plan.price)}</span>;
    case 'next':
      return plan.next ? (
        <span>
          <span className="whitespace-nowrap">{shortDay(plan.next.date)}</span>{' '}
          <span className="text-ink-3">· {plan.next.free === 0 && plan.next.total > 0 ? 'Lleno' : `${plan.next.booked}/${plan.next.total}`}</span>
        </span>
      ) : (
        <span className="text-ink-3">Sin fechas</span>
      );
    case 'travelers':
      return plan.travelers > 0 ? <span className="figure">{plan.travelers}</span> : <span className="text-ink-3">—</span>;
    case 'rating':
      return plan.rating ? (
        <span className="inline-flex items-center gap-1.5">
          <Stars value={plan.rating.average} /> <span className="figure">{decimal1(plan.rating.average)}</span>{' '}
          <span className="text-ink-3">({plan.rating.count})</span>
        </span>
      ) : (
        <span className="text-ink-3">Sin reseñas</span>
      );
    default:
      // Solo de lectura: publicar o despublicar se hace en Planes.
      return plan.published ? <span className="pill pill-ok">Publicado</span> : <span className="pill pill-neutral">Sin publicar</span>;
  }
}

/**
 * «Tus planes»: una fila por plan con su precio, su próxima salida y sus cupos, los viajeros del período, su calificación y
 * si está publicado. Es de lectura: para editar un plan o cambiar si se publica se va a Planes.
 */
export default function YourPlans({ plans }: { plans: PlanRow[] }) {
  return (
    <section className="card overflow-hidden" aria-labelledby="h-your-plans" data-your-plans="">
      <div className="flex min-h-14 items-center justify-between gap-3 px-4.5 py-3">
        <h2 id="h-your-plans" className="flex items-center gap-2 font-sans text-body font-semibold">
          Tus planes{' '}
          <span className="rounded-pill bg-sunken px-1.75 text-note font-semibold text-ink-3" data-plans-count="">
            {plans.length}
          </span>
        </h2>
        <a href="#/planes" className="link text-detail">
          Ir a Planes
        </a>
      </div>
      <DataTable
        caption="Tus planes, con su próxima salida, los viajeros del período y su calificación"
        columns={COLUMNS}
        rows={plans}
        rowKey={(p) => p.id}
        cell={cell}
        empty={
          <span data-phrase="">
            Aún no tienes planes.{' '}
            <a className="link" href="#/planes/nuevo">
              Crear tu primer plan
            </a>
          </span>
        }
      />
    </section>
  );
}
