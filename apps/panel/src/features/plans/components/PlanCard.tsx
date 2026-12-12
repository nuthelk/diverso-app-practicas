import { useId } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Stars from '@/shared/ui/Stars';
import { cop, decimal1 } from '@/shared/lib/format';
import { categoryLabel, type Plan } from '../model/plan';
import { departureChips } from '../model/plan-list';
import PlanCover from './PlanCover';

/** Un chip de salida: solo informa (no es un botón ni un filtro), así que no usa `.chip`. */
const CHIP = 'inline-flex min-h-[26px] items-center gap-1 rounded-pill border border-line-strong bg-surface px-2.5 text-detail whitespace-nowrap';

/**
 * La tarjeta de un plan en la lista: portada con su estado, título (enlace a la página del plan), lugar, precio «por
 * persona», calificación, las próximas salidas como chips (vendidos/cupo, o «Lleno») y el pie con el interruptor de
 * publicación (pide confirmación), «Fechas y cupos», editar y «Ver plan». Sin salidas próximas avisa y ofrece agregarlas.
 */
export default function PlanCard({
  plan,
  onTogglePublished,
  onOpenDates,
}: {
  plan: Plan;
  /** Publicar o despublicar: quien la usa pregunta antes de hacerlo. */
  onTogglePublished: () => void;
  onOpenDates: () => void;
}) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const datesLabelId = `${uid}-dates`;
  const statusId = `${uid}-status`;
  const published = plan.estado === 'publicado';
  const { chips, more } = departureChips(plan);
  const planUrl = `#/planes/${plan.id}`;

  return (
    <article aria-labelledby={titleId} className="card flex h-full flex-col overflow-hidden">
      <PlanCover url={plan.fotos[0] ?? null} href={planUrl} className="mx-2 mt-2 h-37.5">
        <span className={`pill absolute top-2.5 left-2.5 ring-2 ring-surface ${published ? 'pill-ok' : 'pill-neutral'}`}>
          {published ? 'Publicado' : 'Sin publicar'}
        </span>
      </PlanCover>

      <div className="flex flex-1 flex-col gap-2 px-4 pt-3 pb-3.5">
        <h2 id={titleId} className="line-clamp-2 min-h-[2.7em] font-sans text-body leading-snug font-semibold">
          <a href={planUrl} className="hover:underline hover:underline-offset-4">
            {plan.titulo}
          </a>
        </h2>
        <p className="flex items-center gap-1.5 text-detail text-ink-2">
          <Icon path={ICONS.pin} className="size-3.5" />
          {plan.destino} · {categoryLabel(plan.categoria)} · {plan.duracion_texto}
        </p>
        <p className="flex items-baseline gap-1.5 text-detail text-ink-3">
          <b className="figure text-section text-ink">{cop(plan.precio_cop)}</b> por persona
        </p>
        <p className="flex items-center gap-1.5 text-detail">
          {plan.reviews_count > 0 ? (
            <>
              <Stars value={plan.rating_promedio} />
              <b className="font-semibold">{decimal1(plan.rating_promedio)}</b>{' '}
              <span className="text-ink-3">
                ({plan.reviews_count}
                <span className="sr-only"> reseñas</span>)
              </span>
            </>
          ) : (
            <span className="text-ink-3">Sin reseñas todavía</span>
          )}
        </p>

        <div className="mt-auto flex flex-col gap-1.5 pt-1">
          <p id={datesLabelId} className="text-note font-semibold text-ink-3">
            Próximas salidas
          </p>
          {chips.length === 0 ? (
            <div className="flex min-h-[26px] flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-detail text-ink-2">
              <span>Sin fechas con cupos — agrega fechas para vender</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenDates}>
                <Icon path={ICONS.plus} className="size-3.5" />
                Agregar fechas
              </button>
            </div>
          ) : (
            <ul aria-labelledby={datesLabelId} className="flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <li key={c.id} className={`${CHIP} ${c.full ? 'text-ok' : 'text-ink-2'}`}>
                  {c.label} ·{' '}
                  {c.full ? (
                    'Lleno'
                  ) : (
                    <>
                      <b className="font-semibold text-ink">
                        {c.sold}/{c.capacity}
                      </b>
                      <span className="sr-only"> cupos vendidos</span>
                    </>
                  )}
                </li>
              ))}
              {more > 0 && (
                <li className={`${CHIP} text-ink-2`}>
                  +{more}
                  <span className="sr-only"> fechas más</span>
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line px-4 py-2.5">
        <label className="inline-flex items-center gap-2 text-detail text-ink-2">
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={published}
            aria-labelledby={statusId}
            onChange={onTogglePublished}
          />
          <span id={statusId}>{published ? 'Publicado' : 'Sin publicar'}</span>
        </label>
        <span className="flex items-center gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenDates}>
            <Icon path={ICONS.calendar} className="size-3.5" />
            Fechas y cupos
          </button>
          <a
            href={`#/planes/editar/${plan.id}`}
            className="icon-button size-8 border-transparent bg-transparent"
            aria-label={`Editar ${plan.titulo}`}
            title="Editar"
          >
            <Icon path={ICONS.pencil} className="size-4" />
          </a>
          <a href={planUrl} className="link">
            Ver plan<span className="sr-only">: {plan.titulo}</span>
          </a>
        </span>
      </footer>
    </article>
  );
}
