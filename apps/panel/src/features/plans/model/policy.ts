/**
 * Política de cancelación de un plan: los números que usa el backend para reembolsar
 * (ventana gratuita, tramo parcial y hora de salida) y el texto que lee el viajero,
 * generado SIEMPRE desde esos números para que nunca se contradigan.
 */

import { NOTES_WITH_POLICY_MESSAGE } from '@/shared/api/errors';
import type { PlanDraft } from './plan';

export type PolicyNumbers = Pick<
  PlanDraft,
  'freeCancellationHours' | 'partialRefundHours' | 'partialRefundPercent'
>;

/** Números + notas: lo que define el texto completo que lee el viajero. */
export type PolicyWithNotes = PolicyNumbers & Pick<PlanDraft, 'policyNotes'>;

export type PolicyErrors = Partial<
  Record<'freeHours' | 'partialHours' | 'partialPercent' | 'departureTime' | 'notes', string>
>;

const hoursText = (n: number) => `${n} ${n === 1 ? 'hora' : 'horas'}`;

const isInteger = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const hasValue = (v: unknown) => v !== null && v !== undefined && !Number.isNaN(v);

/** «Cancelación gratuita hasta 48 horas antes. Entre 48 y 24 horas: reembolso del 50 %. Menos de 24 horas: sin reembolso.» */
export function policyText(p: PolicyNumbers): string {
  const free = p.freeCancellationHours;
  const base = `Cancelación gratuita hasta ${hoursText(free)} antes.`;
  const partial = p.partialRefundHours;
  const pct = p.partialRefundPercent;
  if (!hasValue(partial) || !hasValue(pct)) return `${base} Menos de ${hoursText(free)}: sin reembolso.`;
  if (partial === 0) return `${base} Menos de ${hoursText(free)}: reembolso del ${pct} %.`;
  return `${base} Entre ${free} y ${hoursText(partial!)}: reembolso del ${pct} %. Menos de ${hoursText(partial!)}: sin reembolso.`;
}

/**
 * Recorta y colapsa espacios, tabuladores y saltos de línea (igual que normalizar_notas_politica en SQL).
 * Se escribe con clases explícitas, no con \s, para que SQL y TS coincidan carácter por carácter.
 */
export function normalizeNotes(notes: string | null | undefined): string {
  return (notes ?? '').replace(/[ \t\r\n]+/g, ' ').replace(/^ | $/g, '');
}

/**
 * Texto completo: el canónico de los números y, si el plan tiene notas (frases que no son política, p. ej.
 * «Avisar restricciones alimentarias.»), las notas detrás. Igual que texto_politica_con_notas en SQL.
 */
export function fullPolicyText(p: PolicyWithNotes): string {
  const notes = normalizeNotes(p.policyNotes);
  return notes === '' ? policyText(p) : `${policyText(p)} ${notes}`;
}

/**
 * Expresiones que reconocen una regla de política dentro de unas notas: las frases de politica_desde_texto
 * («Cancelación gratuita hasta N …», «Entre N y M …: …», «Menos de N …: …») y la redacción libre de un reembolso
 * («Reembolso del 100 % hasta 1 hora antes.», «Sin reembolso a menos de 12 horas.»). Son LAS MISMAS cadenas que
 * notas_con_politica en SQL (migración 0007): ASCII, sin delimitadores de palabra, sin distinguir mayúsculas, y
 * [^.] limita cada una a una frase. Las pruebas SQL y vitest afirman los mismos vectores. Es una guarda de
 * coherencia, no un analizador de lenguaje: lo que se reembolsa lo deciden siempre los números.
 */
const RULES_IN_NOTES = [
  'reembols|reintegr|devoluciones',
  '(devol|devuelv)[^ ]*( [^ ]+){0,3} (dinero|valor|pago|plata|abono|monto|total)',
  '(dinero|valor|pago|plata|abono|monto)( [^ ]+){0,3} (devol|devuelv)',
  'cancel[^ ]*( [^ ]+){0,2} (gratis|gratuit)',
  'grat(is|uit)[^ ]* hasta',
  'cancel[^.]*[0-9]+ ?(%|h(rs?|oras?)?|d.as?)([^a-z]|$)',
  '[0-9]+ ?(%|h(rs?|oras?)?|d.as?)([^a-z]|$)[^.]*cancel',
  'cancel[^.]*(penaliz|multa|cobr|(sin|con) (costo|cargo|penal|recargo))',
  '(sin|con) (costo|cargo|penal|recargo)[^.]*cancel',
  'entre [0-9]+ y [0-9]+ (horas?|d.as?) ?:',
  'menos de [0-9]+ (horas?|d.as?) ?:',
].map((re) => new RegExp(re, 'i'));

/** ¿Alguna frase de las notas es una regla de política (que podría contradecir los números)? */
export function notesHavePolicy(notes: string | null | undefined): boolean {
  const text = normalizeNotes(notes).normalize('NFC');
  return RULES_IN_NOTES.some((rule) => rule.test(text));
}

/** Mismas reglas que los CHECK de la BD (plans_politica_parcial_coherente y rangos) y que el disparador de notas. */
export function validatePolicy(
  p: PolicyNumbers & { departureTime: string; policyNotes?: string | null },
): PolicyErrors {
  const errors: PolicyErrors = {};
  const free = p.freeCancellationHours;
  if (!isInteger(free) || free <= 0) {
    errors.freeHours = 'Indica las horas de cancelación gratuita (un número entero mayor a 0).';
  }

  const hasPartial = hasValue(p.partialRefundHours);
  const hasPct = hasValue(p.partialRefundPercent);
  if (hasPartial !== hasPct) {
    const msg = 'Completa la ventana y el porcentaje del reembolso parcial, o deja ambos vacíos.';
    if (hasPartial) errors.partialPercent = msg;
    else errors.partialHours = msg;
  } else if (hasPartial && hasPct) {
    const partial = p.partialRefundHours;
    const pct = p.partialRefundPercent;
    if (!isInteger(partial) || partial < 0) {
      errors.partialHours = 'Las horas del reembolso parcial deben ser un número entero (0 o más).';
    } else if (isInteger(free) && free > 0 && partial >= free) {
      errors.partialHours = 'La ventana parcial debe ser menor que la de cancelación gratuita.';
    }
    if (!isInteger(pct) || pct < 1 || pct > 99) {
      errors.partialPercent = 'El porcentaje del reembolso parcial debe estar entre 1 y 99.';
    }
  }

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.departureTime)) {
    errors.departureTime = 'Indica la hora de salida en formato HH:MM (hora de Colombia).';
  }
  if (notesHavePolicy(p.policyNotes)) errors.notes = NOTES_WITH_POLICY_MESSAGE;
  return errors;
}

/** Postgres devuelve la hora como «06:00:00»; el formulario trabaja con «06:00». */
export function shortTime(h: string | null | undefined): string {
  return h ? h.slice(0, 5) : '06:00';
}

/** Copia del borrador con el texto de la política generado desde sus números y sus notas. */
export function withGeneratedPolicy(d: PlanDraft): PlanDraft {
  const policyNotes = normalizeNotes(d.policyNotes);
  return { ...d, policyNotes, cancellationPolicy: fullPolicyText({ ...d, policyNotes }) };
}
