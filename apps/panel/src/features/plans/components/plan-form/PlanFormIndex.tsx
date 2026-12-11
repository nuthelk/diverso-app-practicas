import { useId, type MouseEvent, type RefObject } from 'react';
import { useMediaQuery } from '@/shared/lib/useMediaQuery';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import StatusPill from '@/shared/ui/StatusPill';
import { useSectionSpy } from '../../hooks/useSectionSpy';
import type { PlanStatus } from '../../model/plan';
import {
  PLAN_SECTIONS,
  progressText,
  readyCount,
  sectionTitleId,
  type PlanSectionId,
  type SectionState,
  type SectionStatus,
} from '../../model/plan-form-sections';

/** Por debajo de `lg` (la misma frontera del CSS): el índice va arriba, sin quedarse fijo, y «Guardar» en la barra. */
const NARROW_SCREEN = 'not all and (min-width: 64rem)';

const SECTION_IDS: readonly PlanSectionId[] = PLAN_SECTIONS.map((s) => s.id);

/** Lo que el lector de pantalla oye después del título de la sección (la marca de color no se lee). */
const STATE_TEXT: Record<SectionState, string> = { ready: '(lista)', attention: '(por revisar)', neutral: '' };

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Props = {
  title: string;
  status: PlanStatus;
  /** Plan nuevo: se avisa que se guarda como borrador. */
  isNew: boolean;
  saving: boolean;
  /** Por qué no se puede guardar todavía; '' si se puede. */
  blockedReason: string;
  sections: SectionStatus[];
  /** El final del formulario: al verse, la sección actual es la última. */
  end: RefObject<HTMLElement | null>;
};

/**
 * El índice del formulario de plan: título y estado del plan, el progreso, las seis secciones (con su estado, la
 * actual resaltada) y «Guardar» (envía el formulario `plan-form`; con `blockedReason` se desactiva y dice por qué).
 *
 * En pantallas anchas es una tarjeta a la izquierda que se queda fija bajo la barra del panel, con «Guardar» al pie.
 * En las angostas «Guardar» va en una barra compacta con el título, pegada arriba (abajo está la barra de secciones
 * del panel), y la lista de secciones queda arriba del formulario, sin quedarse fija. Un solo «Guardar» y un solo
 * título en el DOM: se elige dónde dibujarlos según el ancho.
 */
export default function PlanFormIndex({ title, status, isNew, saving, blockedReason, sections, end }: Props) {
  const reasonId = useId();
  const narrow = useMediaQuery(NARROW_SCREEN);
  const { active, activate } = useSectionSpy(SECTION_IDS, end);

  /** Lleva a la sección sin tocar la URL (el panel enruta con el hash) y le pasa el foco a su título. */
  function go(e: MouseEvent<HTMLAnchorElement>, id: PlanSectionId) {
    e.preventDefault();
    activate(id);
    document.getElementById(id)?.scrollIntoView?.({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    document.getElementById(sectionTitleId(id))?.focus({ preventScroll: true });
  }

  const hint = (
    <p className="text-detail text-ink-2">
      {isNew && 'Se guarda como borrador; lo publicas desde la lista de planes. '}Los campos con * son obligatorios.
    </p>
  );
  const saveButton = (className: string) => (
    <button
      form="plan-form"
      type="submit"
      disabled={saving || blockedReason !== ''}
      aria-describedby={blockedReason ? reasonId : undefined}
      className={`btn btn-primary ${className}`}
    >
      {saving ? 'Guardando…' : 'Guardar'}
    </button>
  );
  const reason = blockedReason && (
    <p id={reasonId} className="text-detail text-ink-2">
      {blockedReason}
    </p>
  );
  const nav = <SectionsNav sections={sections} active={active} onGo={go} columns={narrow} />;

  if (narrow) {
    // Hermanos del formulario (no envueltos): la barra se queda pegada mientras dure la columna de la página.
    return (
      <>
        <div className="sticky top-15 z-30 -mx-4 border-b border-line bg-canvas/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6">
          {/* Una sola línea (es una barra fija): si no cabe, se recorta el título y no el botón. */}
          <div className="flex items-center gap-2">
            <a href="#/planes" aria-label="Volver a planes" className="grid size-11 shrink-0 place-items-center rounded-pill text-primary hover:bg-sunken">
              <Icon path={ICONS.back} className="size-5" />
            </a>
            <h1 className="min-w-0 truncate text-lead sm:text-section">{title}</h1>
            <span className="shrink-0">
              <StatusPill status={status} />
            </span>
            {saveButton('ml-auto shrink-0')}
          </div>
          {reason && <div className="mt-1 text-right">{reason}</div>}
        </div>
        <div className="card space-y-4 p-4">
          {hint}
          {nav}
        </div>
      </>
    );
  }

  return (
    <div className="card space-y-5 p-5 lg:sticky lg:top-19 lg:max-h-[calc(100dvh-6rem)] lg:flex-[1_0_260px] lg:overflow-y-auto lg:max-w-[300px]">
      <div>
        <a href="#/planes" aria-label="Volver a planes" className="link mb-1 inline-flex min-h-11 items-center gap-1.5 text-body">
          <Icon path={ICONS.back} className="size-4" />
          Planes
        </a>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-page text-balance">{title}</h1>
          <StatusPill status={status} />
        </div>
      </div>
      {nav}
      {/* En una pantalla baja la tarjeta se desplaza por dentro: el pie con «Guardar» queda siempre a la vista. */}
      <div className="space-y-2 border-t border-line pt-4 lg:sticky lg:bottom-0 lg:-mx-5 lg:-mb-5 lg:bg-surface lg:px-5 lg:pb-5">
        {saveButton('w-full')}
        {reason}
        {hint}
      </div>
    </div>
  );
}

/** El progreso y la lista de secciones (enlaces a su ancla, con su estado y su detalle). */
function SectionsNav({
  sections,
  active,
  onGo,
  columns,
}: {
  sections: SectionStatus[];
  active: PlanSectionId;
  onGo: (e: MouseEvent<HTMLAnchorElement>, id: PlanSectionId) => void;
  /** Con el ancho de la página (pantallas angostas), la lista va en columnas para ocupar menos alto. */
  columns: boolean;
}) {
  const ready = readyCount(sections);
  const progress = progressText(sections);
  return (
    <nav aria-label="Secciones del plan" className="space-y-3">
      <div>
        <p className="flex items-baseline justify-between gap-2 text-detail text-ink-2">
          <span className="font-bold">Progreso</span>
          <span className="figure">{progress}</span>
        </p>
        <div
          role="progressbar"
          aria-label="Secciones listas"
          aria-valuemin={0}
          aria-valuemax={sections.length}
          aria-valuenow={ready}
          aria-valuetext={progress}
          className="mt-1.5 h-2 overflow-hidden rounded-pill bg-sunken"
        >
          <div className="h-full rounded-pill bg-primary transition-[width]" style={{ width: `${(ready / sections.length) * 100}%` }} />
        </div>
      </div>
      <ol className={`grid gap-0.5 ${columns ? 'sm:grid-cols-2 md:grid-cols-3' : ''}`}>
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={s.id === active ? 'true' : undefined}
              onClick={(e) => onGo(e, s.id)}
              className="relative flex items-start gap-3 rounded-field px-3 py-2 text-ink-2 transition-colors hover:bg-sunken hover:text-ink
                aria-[current=true]:bg-sunken aria-[current=true]:text-ink aria-[current=true]:before:absolute aria-[current=true]:before:inset-y-2
                aria-[current=true]:before:left-0 aria-[current=true]:before:w-[3px] aria-[current=true]:before:rounded-pill aria-[current=true]:before:bg-primary"
            >
              <StateMark state={s.state} />{' '}
              <span className="min-w-0">
                <span data-section-title className="block font-bold text-ink">
                  {s.title}
                </span>
                {STATE_TEXT[s.state] && <span className="sr-only"> {STATE_TEXT[s.state]}</span>}{' '}
                <span className="block text-detail">{s.detail}</span>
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
  const base = 'mt-0.5 grid size-6 shrink-0 place-items-center rounded-pill';
  if (state === 'ready') {
    return (
      <span aria-hidden="true" className={`${base} bg-ok text-on-ok`}>
        <Icon path={ICONS.check} className="size-3.5" />
      </span>
    );
  }
  if (state === 'attention') {
    // El «!» va en el CSS (`content`), no en el texto: así no se suma al texto del enlace.
    return <span aria-hidden="true" className={`${base} bg-warn-soft text-detail font-bold text-warn before:content-['!']`} />;
  }
  return <span aria-hidden="true" className={`${base} border border-edge`} />;
}
