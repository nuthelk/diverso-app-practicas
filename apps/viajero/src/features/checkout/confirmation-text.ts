import type { ItineraryStep, Payment } from '@/core';

/** Cuántos pasos del itinerario muestra la confirmación antes de remitir al resto en la app. */
export const MAX_ITINERARY_STEPS = 5;

/** «Pagado con Nequi, ref. SIM-DIV-FUT01 (prueba)» del detalle de la confirmación. */
export function paidWithLabel(payment: Payment): string {
  return `Pagado con ${payment.methodAndReference}`;
}

export interface ItineraryPreview {
  steps: readonly ItineraryStep[];
  /** «+ 1 paso más en la app» / «+ 3 pasos más en la app»; null si se ven todos. */
  moreLabel: string | null;
}

/** El itinerario inmediato (Anexo 6): los primeros [max] pasos y cuántos más hay en la app. */
export function itineraryPreview(steps: readonly ItineraryStep[], max: number = MAX_ITINERARY_STEPS): ItineraryPreview {
  const more = steps.length - max;
  return {
    steps: more > 0 ? steps.slice(0, max) : steps,
    moreLabel: more <= 0 ? null : more === 1 ? '+ 1 paso más en la app' : `+ ${more} pasos más en la app`,
  };
}

/** «1 persona» / «2 personas». */
export function travelersLabel(pax: number): string {
  return `${pax} ${pax === 1 ? 'persona' : 'personas'}`;
}
