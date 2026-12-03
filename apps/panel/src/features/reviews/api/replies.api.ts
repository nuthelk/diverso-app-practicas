import { supabase } from '@/shared/api/supabase';
import type { ReviewReply } from '../model/replies';

/**
 * Las respuestas de la agencia a sus reseñas: se leen de `review_replies` (cualquier usuario autenticado puede leerlas)
 * y se escriben solo con `responder_resena`, que crea la respuesta o, si ya existe, cambia su texto. No se borran.
 * Aquí, y solo aquí, se traducen las columnas de la base a los nombres del modelo.
 */

interface ReplyRow {
  review_id: string;
  texto: string;
  created_at: string;
  editada_at: string | null;
}

const REPLY_COLUMNS = 'review_id, texto, created_at, editada_at';

/** Los ids van en la URL (`in.(…)`): de a 100 la consulta no se acerca al límite de largo de una URL. */
const CHUNK = 100;

function replyFromRow(row: ReplyRow): ReviewReply {
  return { text: row.texto, createdAt: row.created_at, editedAt: row.editada_at };
}

/** La respuesta de cada una de esas reseñas, por id de la reseña (las que no tienen respuesta no aparecen). */
export async function reviewReplies(reviewIds: string[]): Promise<Map<string, ReviewReply>> {
  const chunks: string[][] = [];
  for (let i = 0; i < reviewIds.length; i += CHUNK) chunks.push(reviewIds.slice(i, i + CHUNK));
  const results = await Promise.all(
    chunks.map(async (chunk) => {
      const { data, error } = await supabase.from('review_replies').select(REPLY_COLUMNS).in('review_id', chunk);
      if (error) throw error;
      return (data ?? []) as ReplyRow[];
    }),
  );
  return new Map(results.flat().map((row) => [row.review_id, replyFromRow(row)]));
}

/**
 * Publica la respuesta a la reseña o cambia su texto (el servidor marca `editada_at`). Devuelve la respuesta guardada.
 * Los errores (`RESENA_NO_EXISTE`, `NO_ES_TU_RESENA`, `RESPUESTA_INVALIDA`) se propagan: los traduce `replyErrorMessage`.
 */
export async function replyToReview(reviewId: string, text: string): Promise<ReviewReply> {
  const { data, error } = await supabase.rpc('responder_resena', { p_review_id: reviewId, p_texto: text.trim() });
  if (error) throw error;
  // Una función que devuelve una fila llega como objeto; una que devuelve `setof`/`table`, como lista.
  const row = (Array.isArray(data) ? data[0] : data) as ReplyRow | null | undefined;
  if (!row) throw new Error('ERROR_INTERNO');
  return replyFromRow(row);
}
