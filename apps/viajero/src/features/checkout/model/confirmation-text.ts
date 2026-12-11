import { itineraryDays, type ItineraryDay, type ItineraryStep, type Payment } from '@/core';

/** Cuántos pasos del itinerario muestra la confirmación antes de remitir al resto en la app. */
export const MAX_ITINERARY_STEPS = 5;

/** «Pagado con Nequi, ref. SIM-DIV-FUT01 (prueba)» del detalle de la confirmación. */
export function paidWithLabel(payment: Payment): string {
  return `Pagado con ${payment.methodAndReference}`;
}

export interface ItineraryPreview {
  /**
   * Los pasos que se ven, por día y hora, agrupados por día («Día 1», «Día 2»…: `itineraryDayLabel`);
   * un plan de un día es un solo grupo sin día (sin títulos, como siempre).
   */
  days: readonly ItineraryDay[];
  /** «+ 1 paso más en la app» / «+ 3 pasos más en la app»; null si se ven todos. */
  moreLabel: string | null;
}

/**
 * El itinerario inmediato (Anexo 6): los primeros [max] pasos EN EL ORDEN EN QUE SE MUESTRAN (día y
 * hora, no el orden en que se escribieron) y cuántos más hay en la app. Con el largo del itinerario
 * como [max] se ven todos (el detalle de la reserva).
 */
export function itineraryPreview(steps: readonly ItineraryStep[], max: number = MAX_ITINERARY_STEPS): ItineraryPreview {
  const more = steps.length - max;
  const days: ItineraryDay[] = [];
  let left = max;
  for (const day of itineraryDays(steps)) {
    if (left <= 0) break;
    days.push(day.steps.length > left ? { day: day.day, steps: day.steps.slice(0, left) } : day);
    left -= day.steps.length;
  }
  return {
    days,
    moreLabel: more <= 0 ? null : more === 1 ? '+ 1 paso más en la app' : `+ ${more} pasos más en la app`,
  };
}

/** «1 persona» / «2 personas». */
export function travelersLabel(pax: number): string {
  return `${pax} ${pax === 1 ? 'persona' : 'personas'}`;
}
