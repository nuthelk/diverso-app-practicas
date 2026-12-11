/**
 * Aviso que otra pantalla deja para el login antes de cerrar la sesión (T8: «Eliminamos tu cuenta y tus
 * datos personales.»). Mismo patrón que `features/bookings/navigation/between-screens.ts`: estado de módulo,
 * pequeño y consumible. Se deja ANTES de cerrar la sesión (el guard lleva al login en cuanto se
 * cierra); el login lo lee al montarse y lo olvida en su efecto (leerlo no lo borra: React puede
 * montar dos veces en desarrollo).
 */

let pending: string | null = null;

export function leaveLoginNotice(text: string): void {
  pending = text;
}

/** El aviso pendiente, o null. */
export function loginNotice(): string | null {
  return pending;
}

export function forgetLoginNotice(): void {
  pending = null;
}
