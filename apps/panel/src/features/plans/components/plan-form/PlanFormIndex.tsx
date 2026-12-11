import type { MouseEvent, RefObject } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { useSectionSpy } from '../../hooks/useSectionSpy';
import {
  PLAN_SECTIONS,
  progressText,
  readyCount,
  sectionTitleId,
  type PlanSectionId,
  type SectionState,
  type SectionStatus,
} from '../../model/plan-form-sections';

const SECTION_IDS: readonly PlanSectionId[] = PLAN_SECTIONS.map((s) => s.id);

/** Lo que el lector de pantalla oye después del título de la sección (la marca de color no se lee). */
const STATE_TEXT: Record<SectionState, string> = { ready: '(lista)', attention: '(por revisar)', neutral: '' };

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * El índice del formulario de plan: el progreso y las seis secciones, cada una con su estado (lista, por revisar u
 * opcional), su detalle y la actual resaltada. Es un enlace a la ancla de cada tarjeta que no toca la URL (el panel
 * enruta con el hash) y le pasa el foco a su título. Desde 1180 px se queda fijo a la izquierda mientras se recorre el
 * formulario; más angosto va arriba, en fila y sin quedarse fijo.
 */
export default function PlanFormIndex({
  sections,
  end,
}: {
  sections: SectionStatus[];
  /** El final del formulario: al verse, la sección actual es la última. */
  end: RefObject<HTMLElement | null>;
}) {
  const { active, activate } = useSectionSpy(SECTION_IDS, end);
  const ready = readyCount(sections);
  const progress = progressText(sections);

  function go(e: MouseEvent<HTMLAnchorElement>, id: PlanSectionId) {
    e.preventDefault();
    activate(id);
    document.getElementById(id)?.scrollIntoView?.({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    document.getElementById(sectionTitleId(id))?.focus({ preventScroll: true });
  }

  return (
    <nav aria-label="Secciones del plan" className="space-y-3 min-[1180px]:sticky min-[1180px]:top-4">
      <div className="px-2.5">
        <p className="flex items-baseline justify-between gap-2 text-detail text-ink-3">
          <span className="font-semibold">Progreso</span>
          <span className="figure">{progress}</span>
        </p>
        <div
          role="progressbar"
          aria-label="Secciones listas"
          aria-valuemin={0}
          aria-valuemax={sections.length}
          aria-valuenow={ready}
          aria-valuetext={progress}
          className="mt-1.5 h-1.5 overflow-hidden rounded-pill bg-sunken"
        >
          <div className="h-full rounded-pill bg-accent transition-[width]" style={{ width: `${(ready / sections.length) * 100}%` }} />
        </div>
      </div>
      <ol className="flex flex-col gap-0.5 max-[1180px]:flex-row max-[1180px]:flex-wrap">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={s.id === active ? 'true' : undefined}
              onClick={(e) => go(e, s.id)}
              className="flex min-h-9 items-start gap-2.5 rounded-field px-2.5 py-2 text-detail font-medium text-ink-2 hover:bg-hover hover:text-ink
                aria-[current=true]:bg-sunken aria-[current=true]:font-semibold aria-[current=true]:text-ink"
            >
              <StateMark state={s.state} />{' '}
              <span className="min-w-0">
                <span data-section-title className="block leading-[18px]">
                  {s.title}
                </span>
                {STATE_TEXT[s.state] && <span className="sr-only"> {STATE_TEXT[s.state]}</span>}{' '}
                <span className="block text-note font-normal text-ink-3">{s.detail}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** La marca de estado (decorativa: el estado se lee en texto oculto junto al título). */
function StateMark({ state }: { state: SectionState }) {
  const base = 'grid size-[18px] shrink-0 place-items-center rounded-pill';
  if (state === 'ready') {
    return (
      <span aria-hidden="true" className={`${base} bg-accent text-on-accent`}>
        <Icon path={ICONS.check} className="size-3 stroke-[2.4]" />
      </span>
    );
  }
  if (state === 'attention') {
    // El «!» va en el CSS (`content`), no en el texto: así no se suma al texto del enlace.
    return <span aria-hidden="true" className={`${base} bg-warn-soft text-note font-bold text-warn before:content-['!']`} />;
  }
  return <span aria-hidden="true" className={`${base} border-[1.5px] border-edge`} />;
}
