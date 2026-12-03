/**
 * La respuesta pública de la agencia a una reseña (tabla `review_replies`, función `responder_resena`): una por
 * reseña, editable pero nunca borrable. El mapeo de las columnas (`texto`, `editada_at`…) vive en `api/replies.api.ts`.
 */

import { bogotaDate } from '@/features/plans/model/plan';
import { proseDate } from '@/shared/lib/format';
import type { AgencyReview } from './reviews';

export interface ReviewReply {
  text: string;
  createdAt: string;
  /** null si nunca se editó. */
  editedAt: string | null;
}

/** Una reseña de la agencia con su respuesta, o null si aún no la responde. */
export type ReviewWithReply = AgencyReview & { reply: ReviewReply | null };

/** Límites del texto, los mismos del servidor (`RESPUESTA_INVALIDA`): se cuentan recortados. */
export const REPLY_MIN_LENGTH = 2;
export const REPLY_MAX_LENGTH = 1000;

/** Por qué la respuesta no sirve todavía (recortada, de 2 a 1000), o undefined si sirve. */
export function validateReply(text: string): string | undefined {
  const length = text.trim().length;
  if (length === 0) return 'Escribe tu respuesta.';
  if (length < REPLY_MIN_LENGTH) return `La respuesta debe tener al menos ${REPLY_MIN_LENGTH} caracteres.`;
  if (length > REPLY_MAX_LENGTH) return `La respuesta puede tener hasta ${REPLY_MAX_LENGTH} caracteres.`;
  return undefined;
}

/** «12 / 1000»: cuenta lo que se guardará (recortado). */
export function replyCounter(text: string): string {
  return `${text.trim().length} / ${REPLY_MAX_LENGTH}`;
}

/** Lo que se anuncia (región `aria-live`) al llegar al máximo; vacío mientras tanto, para no hablar en cada tecla. */
export function replyLimitNotice(text: string): string {
  return text.trim().length >= REPLY_MAX_LENGTH ? `Llegaste al máximo de ${REPLY_MAX_LENGTH} caracteres.` : '';
}

const stamp = (r: ReviewReply) => Date.parse(r.editedAt ?? r.createdAt);

/**
 * La versión más nueva de una misma respuesta (por su última edición). Las respuestas nunca se borran: si falta una,
 * queda la otra. Con la misma fecha gana [fetched], la que acaba de llegar del servidor.
 */
export function latestReply(current: ReviewReply | null, fetched: ReviewReply | null): ReviewReply | null {
  if (!current) return fetched;
  if (!fetched) return current;
  return stamp(current) > stamp(fetched) ? current : fetched;
}

/**
 * Le pone a cada reseña su respuesta. Con [current] (lo que ya se ve) conserva la más reciente de las dos: una recarga
 * en silencio que salió antes de publicar no borra lo recién publicado.
 */
export function withReplies(
  reviews: AgencyReview[],
  replies: Map<string, ReviewReply>,
  current: ReviewWithReply[] = [],
): ReviewWithReply[] {
  const shown = new Map(current.map((r) => [r.id, r.reply]));
  return reviews.map((r) => ({ ...r, reply: latestReply(shown.get(r.id) ?? null, replies.get(r.id) ?? null) }));
}

/** Una respuesta lista para pintar. */
export interface DisplayedReply {
  text: string;
  /** Día de Bogotá en que se escribió (`2026-11-02`). */
  date: string;
  /** «2 de noviembre de 2026». */
  dateText: string;
  edited: boolean;
}

export function replyForDisplay(reply: ReviewReply): DisplayedReply {
  const date = bogotaDate(new Date(reply.createdAt));
  return { text: reply.text, date, dateText: proseDate(date), edited: reply.editedAt !== null };
}
