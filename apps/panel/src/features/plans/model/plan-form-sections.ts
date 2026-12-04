/**
 * Las seis secciones del formulario de plan (crear y editar): su orden, su ancla y qué tan listas están, para el índice
 * lateral. El estado sale de las mismas reglas que usa el guardado (`priceError`, `validatePolicy`, `stepError`,
 * `isValidCoordinates`…): aquí no se repite ninguna.
 *
 * Cada sección queda en uno de tres estados: lista, pide atención o neutral (opcional, o sin pasos todavía).
 */

import { cop, plural } from '@/shared/lib/format';
import { isOutOfPlan, stepError } from './itinerary';
import { COORDINATES_ERROR, isValidCoordinates } from './meeting-point';
import { photoCounter } from './photos';
import { priceError, type PlanDraft } from './plan';
import { validatePolicy, type PolicyErrors } from './policy';

export const PLAN_SECTIONS = [
  { key: 'essentials', id: 'plan-essentials', title: 'Lo esencial' },
  { key: 'photos', id: 'plan-photos', title: 'Fotos' },
  { key: 'experience', id: 'plan-experience', title: 'La experiencia' },
  { key: 'itinerary', id: 'plan-itinerary', title: 'Itinerario' },
  { key: 'meetingPoint', id: 'plan-meeting-point', title: 'Punto de encuentro' },
  { key: 'cancellation', id: 'plan-cancellation', title: 'Cancelación y reembolsos' },
] as const;

export type PlanSection = (typeof PLAN_SECTIONS)[number];
export type PlanSectionKey = PlanSection['key'];
export type PlanSectionId = PlanSection['id'];

export type SectionState = 'ready' | 'attention' | 'neutral';

export interface SectionStatus {
  key: PlanSectionKey;
  id: PlanSectionId;
  title: string;
  state: SectionState;
  /** Una línea corta para el índice: qué tiene o qué le falta. */
  detail: string;
}

export function planSection(key: PlanSectionKey): PlanSection {
  return PLAN_SECTIONS.find((s) => s.key === key)!;
}

/** El `id` del título de una sección: el índice le pasa el foco. */
export function sectionTitleId(id: PlanSectionId): string {
  return `${id}-title`;
}

/** Lo que el índice necesita del formulario, además del borrador. */
export interface SectionsInput {
  draft: PlanDraft;
  /** Por qué las fotos no dejan guardar (subiendo o con errores); '' si no hay problema. */
  photosBlockedReason: string;
  /** Días del plan según su duración. */
  dayCount: number;
}

type Status = Pick<SectionStatus, 'state' | 'detail'>;

const ready = (detail: string): Status => ({ state: 'ready', detail });
const attention = (detail: string): Status => ({ state: 'attention', detail });
const OPTIONAL: Status = { state: 'neutral', detail: 'Opcional' };

const filled = (text: string) => text.trim() !== '';

function essentials(d: PlanDraft, policyErrors: PolicyErrors): Status {
  if (!filled(d.title)) return attention('Falta: título');
  if (!filled(d.destination)) return attention('Falta: destino');
  if (priceError(d.priceCop)) return attention('Falta: precio');
  if (!filled(d.durationText)) return attention('Falta: duración');
  if (policyErrors.departureTime) {
    return attention(filled(d.departureTime) ? 'Revisa la hora de salida' : 'Falta: hora de salida');
  }
  return ready(`${cop(d.priceCop)} · ${d.durationText}`);
}

function photos(count: number, blockedReason: string): Status {
  if (blockedReason) return attention(blockedReason);
  return count > 0 ? ready(photoCounter(count)) : OPTIONAL;
}

function experience(d: PlanDraft): Status {
  const parts = [filled(d.summary) && 'resumen', filled(d.description) && 'descripción'].filter(Boolean);
  return parts.length > 0 ? ready(`Con ${parts.join(' y ')}`) : OPTIONAL;
}

function itinerary(d: PlanDraft, dayCount: number): Status {
  const steps = d.itinerary;
  if (steps.length === 0) return { state: 'neutral', detail: 'Sin pasos todavía' };
  if (steps.some((s) => isOutOfPlan(s, dayCount))) return attention('Hay pasos en días que el plan ya no tiene');
  if (steps.some((s) => s.unreadableTime !== undefined)) return attention('Elige de nuevo la hora de un paso');
  const error = steps.map((s, i) => stepError(s, i + 1)).find(Boolean);
  if (error) return attention(error.control === 'time' ? 'Falta la hora de un paso' : 'Falta la actividad de un paso');
  return ready(`${steps.length} ${plural(steps.length, 'paso', 'pasos')}`);
}

function meetingPoint(d: PlanDraft): Status {
  const pin = d.meetingPointCoordinates;
  if (pin && !isValidCoordinates(pin)) return attention(COORDINATES_ERROR);
  const address = filled(d.meetingPoint);
  if (address && pin) return ready('Con dirección y ubicación en el mapa');
  if (address) return ready('Con dirección');
  return pin ? ready('Con ubicación en el mapa') : OPTIONAL;
}

/** Qué revisar según el primer campo con error, en el orden del formulario (el mensaje completo va junto al campo). */
const POLICY_ATTENTION: [keyof PolicyErrors, string][] = [
  ['freeHours', 'Revisa las horas de cancelación gratuita'],
  ['partialHours', 'Revisa el reembolso parcial'],
  ['partialPercent', 'Revisa el reembolso parcial'],
  ['notes', 'Las notas no pueden tener reglas de reembolso'],
];

function cancellation(d: PlanDraft, policyErrors: PolicyErrors): Status {
  // La hora de salida también la valida `validatePolicy`, pero se edita (y se cuenta) en «Lo esencial».
  const first = POLICY_ATTENTION.find(([field]) => policyErrors[field]);
  if (first) return attention(first[1]);
  return ready(`Gratis hasta ${d.freeCancellationHours} h antes`);
}

/** El estado de cada sección, en el orden del formulario. */
export function sectionStatuses({ draft, photosBlockedReason, dayCount }: SectionsInput): SectionStatus[] {
  const policyErrors = validatePolicy(draft);
  const byKey: Record<PlanSectionKey, Status> = {
    essentials: essentials(draft, policyErrors),
    photos: photos(draft.photos.length, photosBlockedReason),
    experience: experience(draft),
    itinerary: itinerary(draft, dayCount),
    meetingPoint: meetingPoint(draft),
    cancellation: cancellation(draft, policyErrors),
  };
  return PLAN_SECTIONS.map(({ key, id, title }) => ({ key, id, title, ...byKey[key] }));
}

export function readyCount(statuses: SectionStatus[]): number {
  return statuses.filter((s) => s.state === 'ready').length;
}

/** «2 de 6 listas». */
export function progressText(statuses: SectionStatus[]): string {
  return `${readyCount(statuses)} de ${statuses.length} listas`;
}

/**
 * La sección que el índice resalta mientras se desplaza la página: la última (en el orden del formulario) cuyo borde
 * de arriba ya pasó la línea de lectura (`line`, en px desde arriba de la ventana), aunque la anterior siga asomando.
 * Antes de que alguna llegue, la primera; al llegar al final de la página, la última, que puede ser muy corta para
 * subir hasta la línea. `tops`: cada sección con la posición de su borde de arriba, en orden.
 */
export function pickActiveSection<T extends string>(tops: readonly (readonly [T, number])[], line: number, atEnd: boolean): T {
  if (atEnd) return tops[tops.length - 1]![0];
  const passed = tops.filter(([, top]) => top <= line);
  return (passed.at(-1) ?? tops[0]!)[0];
}
