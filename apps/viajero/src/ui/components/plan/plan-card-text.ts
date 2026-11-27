import type { Plan, PlanDate } from '@/core';
import { formatCOP, formatShortDate, noLineBreaks } from '@/core/utils/formatters';

/**
 * Textos de las tarjetas de plan (`FinalExplorar`, `FinalPlanesAgencia`, `FinalAgencia`), puros
 * para probarlos sin montar nada.
 */

/** Precio de la tarjeta: «$ 475.000» con el «$» pegado a la cifra (U+00A0), para que no quede solo. */
export function cardPrice(amount: number): string {
  return noLineBreaks(formatCOP(amount));
}

/** «4.5 (6)»: promedio con un decimal y cantidad de reseñas; null sin reseñas (la tarjeta dice «Nueva»). */
export function ratingLabel(plan: Pick<Plan, 'isNew' | 'averageRating' | 'reviewsCount'>): string | null {
  if (plan.isNew) return null;
  return `${plan.averageRating.toFixed(1)} (${plan.reviewsCount})`;
}

/** «22 cupos»; «1 cupo». */
export function spotsLabel(spots: number): string {
  return spots === 1 ? '1 cupo' : `${spots} cupos`;
}

/** Próxima salida de la tarjeta de lista: «dom, 29 nov: 22 cupos». */
export function departureSpotsLabel(date: Pick<PlanDate, 'date' | 'availableSpots'>): string {
  return `${formatShortDate(date.date)}: ${spotsLabel(date.availableSpots)}`;
}

/** Carriles, tarjeta ancha y lista: «Guatapé, 2 días / 1 noche» (la duración en minúscula). */
export function placeAndDuration(plan: Pick<Plan, 'destination' | 'durationText'>): string {
  return `${plan.destination}, ${plan.durationText.toLowerCase()}`;
}

/** Tarjeta compacta («En pocas horas»): «Medio día, Guatapé» (la duración primero y tal cual). */
export function durationAndPlace(plan: Pick<Plan, 'destination' | 'durationText'>): string {
  return `${plan.durationText}, ${plan.destination}`;
}
