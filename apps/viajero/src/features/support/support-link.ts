import { maskPhone, whatsAppNumber, type Booking } from '@/core';
import { departureDayText, joinCodes } from '@/features/bookings/model/booking-format';

/**
 * Ayuda por WhatsApp (T4, D-h): el enlace `wa.me` al WhatsApp Business de Diverso con el mensaje ya
 * escrito, y los textos que lo acompañan. Puro (sin React ni `Linking`): lo abre `open-support-chat`.
 * Los mensajes son mínimos (código, plan y día de la salida): nunca el nombre, el correo, el documento
 * ni el teléfono de la persona.
 */

/**
 * `encodeURIComponent` y además `! ' ( ) *` (RFC 3986), para que nada corte el enlace al pegarlo o al
 * reconocerlo como enlace. El espacio va como %20, como en la documentación de `wa.me`.
 */
function encodeText(text: string): string {
  return encodeURIComponent(text).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * `https://wa.me/<número sin «+»>?text=<mensaje>`; null si no hay número o no sirve (sin número no
 * hay botón de ayuda).
 */
export function whatsAppUrl(number: string | null, message: string): string | null {
  const digits = whatsAppNumber(number);
  return digits === null ? null : `https://wa.me/${digits}?text=${encodeText(message)}`;
}

const GREETING = 'Hola, Diverso.';

/** Desde Perfil › Ayuda. */
export function generalHelpMessage(): string {
  return `${GREETING} Necesito ayuda con la app.`;
}

/**
 * Desde una reserva: «Hola, Diverso. Necesito ayuda con mi reserva DIV-AB12CD34 (Fin de semana en
 * Guatapé, dom 29 nov).». Lo que no se conoce (el plan, la salida) se omite; el código siempre va.
 */
export function bookingHelpMessage(b: Booking): string {
  const context = [b.plan?.title ?? null, departureDayText(b)].filter((part): part is string => !!part).join(', ');
  return `${GREETING} Necesito ayuda con mi reserva ${b.code}${context === '' ? '' : ` (${context})`}.`;
}

/**
 * Desde «Eliminar cuenta» (T8). Con reembolsos rechazados, sus códigos: es lo que el equipo necesita
 * para devolver ese dinero antes de perder el contacto.
 */
export function accountDeletionHelpMessage(rejectedRefunds: readonly string[] = []): string {
  if (rejectedRefunds.length === 0) return `${GREETING} Necesito ayuda para eliminar mi cuenta.`;
  const refunds = rejectedRefunds.length === 1 ? 'un reembolso rechazado' : 'reembolsos rechazados';
  return `${GREETING} Quiero eliminar mi cuenta y tengo ${refunds} (${joinCodes(rejectedRefunds)}).`;
}

/** «+57 300 123 4567», agrupado como el teléfono del perfil; el texto tal cual si no es un número que sirva. */
export function displayPhone(number: string): string {
  const digits = whatsAppNumber(number);
  return digits === null ? number : `+57 ${maskPhone(digits.slice(2))}`;
}

/** El aviso si WhatsApp no se puede abrir: el número, para escribir a mano. */
export function chatFailedMessage(number: string): string {
  return `No pudimos abrir WhatsApp. Escríbenos al ${displayPhone(number)}.`;
}
