import { DiversoError } from '@/core';

/**
 * Texto en español para el viajero de cualquier error que llegue a un view model
 * (`mensaje_de_error.dart`): los de la app (`DiversoError`) con su mensaje propio; los de PostgREST
 * por su código; el resto como error inesperado. Lo usan los view models de todas las
 * funcionalidades (por eso vive en `features/shared`).
 */
export function errorMessageFor(error: unknown): string {
  const failure = error instanceof DiversoError ? error : DiversoError.fromPostgrest(error);
  return failure.userMessage;
}

/**
 * Lo que se puede escribir en `console.warn` de un error que tocó datos personales: solo su tipo y
 * su código (`PostgrestError (23514)`). Nunca el mensaje ni el detalle: un error de la BD puede
 * traer la fila con el número de documento o la fecha de nacimiento (R7).
 */
export function loggableError(error: unknown): string {
  if (error === null) return 'null';
  if (typeof error !== 'object') return typeof error;
  const name = error instanceof Error ? error.name : (error.constructor?.name ?? 'Object');
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' && code !== '' ? `${name} (${code})` : name;
}
