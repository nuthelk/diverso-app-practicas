import { describe, expect, it } from 'vitest';
import { replyErrorMessage } from '@/features/reviews/api/reply-errors';

describe('errores al responder una reseña', () => {
  it.each([
    ['RESENA_NO_EXISTE', 'Esa reseña ya no existe. Recarga la lista.'],
    ['NO_ES_TU_RESENA', 'Solo puedes responder reseñas de los planes de tu agencia.'],
    ['RESPUESTA_INVALIDA', 'La respuesta debe tener entre 2 y 1000 caracteres.'],
  ])('%s se explica en español', (code, text) => {
    expect(replyErrorMessage({ message: code, code: 'P0001' })).toBe(text);
  });

  it('el resto pasa por la traducción común del panel', () => {
    // responder_resena también lanza NO_AUTENTICADO: ya está en el mapa común.
    expect(replyErrorMessage({ message: 'NO_AUTENTICADO', code: 'P0001' })).toBe(
      'Tu sesión expiró. Vuelve a iniciar sesión e inténtalo de nuevo.',
    );
    expect(replyErrorMessage(new TypeError('Failed to fetch'))).toBe(
      'No hay conexión con el servidor. Verifica que el backend esté encendido.',
    );
    expect(replyErrorMessage(new Error('algo raro'))).toBe('algo raro');
  });
});
