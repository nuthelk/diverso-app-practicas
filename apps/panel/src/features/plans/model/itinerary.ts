/**
 * El itinerario del plan: pasos con día, hora (HH:MM, 24 h) y actividad, siempre en orden cronológico.
 *
 * Contrato con la app del viajero (jsonb `plans.itinerario`, lo escribe `api/plan-row.ts`): cada paso es
 * `{ "dia": 2, "hora": "07:30", "actividad": "…" }`, sin `dia` en los planes de un solo día. Los datos viejos traen
 * el día dentro de la hora («Día 1 - 07:30») o una hora escrita a mano («8»): se leen con `stepFromStored`.
 */

import { parseDuration } from './duration';

export interface ItineraryStep {
  /** Clave local de la fila (no se guarda): sigue al paso cuando el itinerario se reordena. */
  key: string;
  /** Día del plan, desde 1 (en un plan de un día, siempre 1). */
  day: number;
  /** HH:MM en 24 h, o '' si todavía no tiene hora. */
  time: string;
  activity: string;
  /** La hora guardada que no se pudo leer («8»): el paso queda sin hora y lo avisa hasta que se elija una. */
  unreadableTime?: string;
}

/** El control de un paso al que el resumen de errores lleva el foco. */
export type StepControl = 'time' | 'activity';

export const OUT_OF_PLAN_DAY_MESSAGE = 'Este paso está en un día que el plan ya no tiene.';

/** Un tope de cordura para el selector de días (un «1000 días» mal escrito no dibuja mil opciones). */
const MAX_PLAN_DAYS = 365;

let lastKey = 0;

/** Una clave nueva para una fila del itinerario. */
export function newStepKey(): string {
  lastKey += 1;
  return `step-${lastKey}`;
}

/** «7:30» → «07:30»; «06:00:00» (un time de Postgres) → «06:00». null si no es una hora de 24 h. */
export function normalizeTime(text: string): string | null {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(text.trim());
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${m[2]}`;
}

/** «Día 2 - 07:30» (también «dia», mayúsculas, guion, raya o solo espacios entre el día y la hora). */
const DAY_PREFIX = /^\s*d[ií]a\s*(\d{1,3})\s*[-–—:,]?\s*(.*)$/i;

/** La hora guardada en texto: el día que traiga adelante (datos viejos) y la hora, o null si no se entiende. */
export function parseStoredTime(text: string): { day: number | null; time: string | null } {
  const m = DAY_PREFIX.exec(text);
  if (m) {
    const day = Number(m[1]);
    return { day: day >= 1 ? day : null, time: normalizeTime(m[2]) };
  }
  return { day: null, time: normalizeTime(text) };
}

const isPositiveInteger = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1;

/**
 * Un paso tal como viene de la base (con los nombres ya traducidos por `plan-row.ts`). El día sale del campo `day`
 * y, si no está, del texto de la hora («Día 2 - 06:30»); sin ninguno, el día 1.
 */
export function stepFromStored(stored: { day?: unknown; time?: unknown; activity?: unknown }): ItineraryStep {
  const rawTime = typeof stored.time === 'string' ? stored.time.trim() : '';
  const parsed = parseStoredTime(rawTime);
  const step: ItineraryStep = {
    key: newStepKey(),
    day: isPositiveInteger(stored.day) ? stored.day : (parsed.day ?? 1),
    time: parsed.time ?? '',
    activity: typeof stored.activity === 'string' ? stored.activity : '',
  };
  if (parsed.time === null && rawTime !== '') step.unreadableTime = rawTime;
  return step;
}

/**
 * Cuántos días tiene el plan según su duración: «3 días» → 3 (una fracción redondea hacia arriba: «1.5 días» → 2).
 * En horas o minutos, o sin una duración legible, el plan es de un día.
 */
export function itineraryDayCount(durationText: string): number {
  const { amount, unit } = parseDuration(durationText);
  if (unit !== 'days' || amount == null || amount <= 1) return 1;
  return Math.min(Math.ceil(amount), MAX_PLAN_DAYS);
}

/** Por día y luego por hora; un paso sin hora va al final de su día. */
export function compareSteps(a: ItineraryStep, b: ItineraryStep): number {
  if (a.day !== b.day) return a.day - b.day;
  if (a.time === b.time) return 0;
  if (a.time === '') return 1;
  if (b.time === '') return -1;
  return a.time < b.time ? -1 : 1;
}

/** Una copia en orden cronológico (estable: los pasos empatados conservan su orden). */
export function sortSteps(steps: ItineraryStep[]): ItineraryStep[] {
  return [...steps].sort(compareSteps);
}

export function isSorted(steps: ItineraryStep[]): boolean {
  return steps.every((s, i) => i === 0 || compareSteps(steps[i - 1], s) <= 0);
}

/**
 * «Agregar paso»: un paso vacío al final, en el último día usado (o el último del plan, si ese ya no existe). Ordena
 * también lo que estuviera pendiente de ordenar. `key` se puede pasar para conocerla antes de actualizar el estado.
 */
export function addStep(steps: ItineraryStep[], dayCount: number, key = newStepKey()): { steps: ItineraryStep[]; key: string } {
  const lastDay = steps.reduce((max, s) => Math.max(max, s.day), 1);
  return { steps: addStepOnDay(steps, Math.min(lastDay, Math.max(dayCount, 1)), key), key };
}

/** «Paso en el día N»: un paso vacío al final de ese día (ordena también lo que estuviera pendiente de ordenar). */
export function addStepOnDay(steps: ItineraryStep[], day: number, key: string): ItineraryStep[] {
  return sortSteps([...steps, { key, day, time: '', activity: '' }]);
}

/** El paso con una hora nueva: elegirla resuelve el aviso de hora ilegible. */
export function withTime(step: ItineraryStep, time: string): ItineraryStep {
  const next: ItineraryStep = { ...step, time };
  delete next.unreadableTime;
  return next;
}

/** Los días del selector de un paso: del 1 al último del plan, y su propio día si el plan ya no lo tiene. */
export function dayOptions(step: ItineraryStep, dayCount: number): number[] {
  const days = Array.from({ length: dayCount }, (_, i) => i + 1);
  return step.day > dayCount ? [...days, step.day] : days;
}

export function isOutOfPlan(step: ItineraryStep, dayCount: number): boolean {
  return step.day > dayCount;
}

/** Lo que el paso avisa apenas se ve (no espera a intentar guardar), y que bloquea el guardado. */
export function stepWarnings(step: ItineraryStep, dayCount: number): string[] {
  const warnings: string[] = [];
  if (isOutOfPlan(step, dayCount)) warnings.push(OUT_OF_PLAN_DAY_MESSAGE);
  if (step.unreadableTime !== undefined) {
    warnings.push(`No pudimos leer la hora guardada («${step.unreadableTime}»). Elige la hora de nuevo.`);
  }
  return warnings;
}

/**
 * Lo que le falta al paso para guardarse (`position` es su número en el itinerario, desde 1), o null. Una hora
 * ilegible no se repite aquí: ya tiene su aviso.
 */
export function stepError(step: ItineraryStep, position: number): { control: StepControl; message: string } | null {
  const missingTime = normalizeTime(step.time) === null && step.unreadableTime === undefined;
  const missingActivity = step.activity.trim() === '';
  if (missingTime && missingActivity) return { control: 'time', message: `Completa la hora y la actividad del paso ${position}.` };
  if (missingTime) return { control: 'time', message: `Elige la hora del paso ${position}.` };
  if (missingActivity) return { control: 'activity', message: `Escribe la actividad del paso ${position}.` };
  return null;
}

/** El `data-field` del control de un paso: el resumen de errores lleva el foco ahí. */
export function stepFieldId(key: string, control: StepControl): string {
  return `itinerary-${key}-${control}`;
}

/** Los pasos incompletos, en orden, como puntos del resumen de errores. */
export function itineraryIssues(steps: ItineraryStep[]): { field: string; message: string }[] {
  return steps.flatMap((s, i) => {
    const error = stepError(s, i + 1);
    return error ? [{ field: stepFieldId(s.key, error.control), message: error.message }] : [];
  });
}

/** Por qué el itinerario no deja guardar todavía (pasos fuera de los días del plan, horas ilegibles); '' si deja. */
export function itineraryBlockedReason(steps: ItineraryStep[], dayCount: number): string {
  const reasons: string[] = [];
  if (steps.some((s) => isOutOfPlan(s, dayCount))) reasons.push('Hay pasos del itinerario en días que el plan ya no tiene.');
  if (steps.some((s) => s.unreadableTime !== undefined)) {
    reasons.push('Elige de nuevo la hora de los pasos del itinerario que no pudimos leer.');
  }
  return reasons.join(' ');
}

/**
 * Los pasos (ya ordenados) agrupados por día, con su número de corrido en todo el itinerario. Con `dayCount`, cada
 * día del plan tiene su grupo aunque no tenga pasos; un día que el plan ya no tiene aparece solo si tiene pasos.
 */
export function groupByDay(
  steps: ItineraryStep[],
  dayCount = 0,
): { day: number; steps: { step: ItineraryStep; position: number }[] }[] {
  const byDay = new Map<number, { step: ItineraryStep; position: number }[]>();
  for (let day = 1; day <= dayCount; day++) byDay.set(day, []);
  steps.forEach((step, i) => {
    const group = byDay.get(step.day) ?? [];
    group.push({ step, position: i + 1 });
    byDay.set(step.day, group);
  });
  return [...byDay.entries()].sort(([a], [b]) => a - b).map(([day, steps]) => ({ day, steps }));
}
