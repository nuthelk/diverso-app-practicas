import { RefundStatus, type AccountDeletionBlockers, type Booking } from '@/core';
import { joinCodes } from '@/features/bookings/model/booking-format';

/**
 * Textos de «Eliminar cuenta» (T8, D-g, OK-5 A y reseñas i). Puros: la hoja (`DeleteAccountSheet`) los
 * dibuja y el view model decide cuáles. Qué se borra y qué se conserva sigue a 0022 y `cuenta-eliminar`:
 * el usuario de Auth, el perfil (nombre, teléfono, fecha de nacimiento, documento), las fotos y los
 * consentimientos se borran; reservas, pagos y reseñas quedan sin dueño (`viajero_id` null).
 */

export const DELETE_ACCOUNT_TITLE = '¿Eliminar tu cuenta?';
/** El velo de la hoja es un botón: se nombra por lo que hace. */
export const DELETE_ACCOUNT_DISMISS = 'Cerrar sin eliminar';

export const DELETED_TITLE = 'Se borra para siempre';
export const DELETED_ITEMS = [
  'Tu cuenta: tu correo y tu contraseña',
  'Tu nombre, teléfono, fecha de nacimiento y documento',
  'Tu foto de perfil',
  'Tus autorizaciones de tratamiento de datos',
] as const;

export const KEPT_TITLE = 'Se conserva, sin tus datos';
/** El texto del plan (T8, según OK-5). */
export const KEPT_TEXT =
  'Tus reservas y pagos, sin tu nombre ni tus datos de contacto, porque la ley nos obliga a guardar los ' +
  'registros contables. Tus reseñas siguen publicadas como “Viajero”.';

export const IRREVERSIBLE_TEXT = 'No se puede deshacer.';

/** La palabra que habilita «Eliminar mi cuenta» (plan T8). */
export const CONFIRMATION_WORD = 'ELIMINAR';
export const CONFIRMATION_LABEL = `Escribe ${CONFIRMATION_WORD} para confirmar`;
export const DELETE_BUTTON = 'Eliminar mi cuenta';
/** Pista del botón: por qué está apagado y, ya encendido, que es destructivo. */
export const DELETE_HINT_LOCKED = `Primero escribe ${CONFIRMATION_WORD} en el campo de arriba.`;
export const DELETE_HINT = 'Borra tu cuenta para siempre. No se puede deshacer.';

export const CHECKING_TEXT = 'Revisando tu cuenta…';
export const LOAD_FAILED_TEXT = 'No pudimos revisar tu cuenta. Revisa tu conexión e intenta de nuevo.';
/** Antes del mensaje del error (500, sin red): la cuenta sigue y se puede reintentar. */
export const DELETE_FAILED_PREFIX = 'No pudimos eliminar tu cuenta.';
export const BLOCKED_TITLE = 'Aún no puedes eliminar tu cuenta';
export const NOT_ALLOWED_TEXT = 'Esta cuenta no se puede eliminar desde la app.';
export const HELP_BUTTON = 'Escríbenos por WhatsApp';

/** Lo que dice el login al terminar (aviso entre pantallas, `features/auth/model/login-notice`). */
export const ACCOUNT_DELETED_NOTICE = 'Eliminamos tu cuenta y tus datos personales.';

/** La palabra, sin mirar mayúsculas ni espacios a los lados (el teclado puede poner la primera en mayúscula). */
export function isConfirmationTyped(text: string): boolean {
  return text.trim().toLocaleUpperCase('es') === CONFIRMATION_WORD;
}

/**
 * Por qué no se puede todavía, una frase por motivo, con los códigos del servidor. Si las listas
 * llegan vacías (el servidor sumó una regla, L8), un texto genérico.
 */
export function blockedReasons(blockers: AccountDeletionBlockers): string[] {
  const reasons: string[] = [];
  const active = blockers.activeBookings;
  if (active.length === 1) {
    reasons.push(
      `Tu reserva ${active[0]} sigue activa (no ha salido o está pendiente de pago). ` +
        'Cancélala o espera a que pase (Mis reservas).',
    );
  } else if (active.length > 1) {
    reasons.push(
      `Tus reservas ${joinCodes(active)} siguen activas (no han salido o están pendientes de pago). ` +
        'Cancélalas o espera a que pasen (Mis reservas).',
    );
  }
  const refunds = blockers.refundsInProgress;
  if (refunds.length === 1) {
    reasons.push(`El reembolso de tu reserva ${refunds[0]} está en curso. Espera a que termine.`);
  } else if (refunds.length > 1) {
    reasons.push(`Los reembolsos de tus reservas ${joinCodes(refunds)} están en curso. Espera a que terminen.`);
  }
  if (reasons.length === 0) {
    reasons.push('Tu cuenta tiene algo pendiente que no deja eliminarla todavía. Inténtalo más tarde.');
  }
  return reasons;
}

/**
 * Códigos de las reservas cuyo reembolso (el más reciente, el que muestra T5) quedó `rechazado`. No
 * bloquean (el servidor deja eliminar), pero con la cuenta se pierde el contacto para devolver ese
 * dinero (R3): la hoja avisa antes de confirmar.
 */
export function rejectedRefundCodes(bookings: readonly Booking[]): string[] {
  return bookings.filter((b) => b.refund?.status === RefundStatus.rejected).map((b) => b.code);
}

/** Aviso del reembolso rechazado. Sin WhatsApp (OK-2 pendiente) no nombra un botón que no aparece. */
export function rejectedRefundWarning(codes: readonly string[], { hasHelp }: { hasHelp: boolean }): string {
  const refunds = codes.length === 1 ? 'un reembolso' : 'reembolsos';
  const contact = hasHelp ? 'escríbenos antes por WhatsApp' : 'contacta a soporte antes de eliminarla';
  return (
    `Tienes ${refunds} que Wompi rechazó (${joinCodes(codes)}). Si eliminas tu cuenta, perderemos tu ` +
    `contacto para devolverte ese dinero: ${contact}.`
  );
}
