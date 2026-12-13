import { formatCOP, LANDING_URL, type Plan } from '@/core';

/**
 * El texto de «Compartir plan»: qué plan es, dónde, cuánto cuesta por persona y de dónde descargar la app
 * (quien lo recibe quizá no la tiene). La dirección va al final y sin punto, para que el enlace quede limpio.
 */
export function planShareMessage(plan: Pick<Plan, 'title' | 'destination' | 'priceCop'>): string {
  return `Mira este plan en Diverso: ${plan.title}, en ${plan.destination}. ${formatCOP(plan.priceCop)} por persona. Descarga la app: ${LANDING_URL}`;
}

/** El aviso si el sistema no deja compartir (por ejemplo, un navegador sin `navigator.share`). */
export const SHARE_FAILED_MESSAGE = 'No pudimos abrir las opciones para compartir.';
