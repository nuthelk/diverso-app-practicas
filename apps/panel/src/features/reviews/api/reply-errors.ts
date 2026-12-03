import { errorMessage } from '@/shared/api/errors';

/**
 * Los códigos que lanza `responder_resena` (como mensaje de la excepción), en texto para la agencia. Es el mismo
 * esquema que `ERROR_MESSAGES` de `shared/api/errors.ts`: el mensaje del servidor incluye el código.
 */
const REPLY_ERROR_MESSAGES: Record<string, string> = {
  RESENA_NO_EXISTE: 'Esa reseña ya no existe. Recarga la lista.',
  NO_ES_TU_RESENA: 'Solo puedes responder reseñas de los planes de tu agencia.',
  RESPUESTA_INVALIDA: 'La respuesta debe tener entre 2 y 1000 caracteres.',
};

/** El error al responder una reseña, en español: primero los códigos de la respuesta, luego los comunes del panel. */
export function replyErrorMessage(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  for (const [code, text] of Object.entries(REPLY_ERROR_MESSAGES)) {
    if (m.includes(code)) return text;
  }
  return errorMessage(e);
}
