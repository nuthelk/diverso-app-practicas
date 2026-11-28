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

/**
 * Nombre accesible de una tarjeta de plan (las cuatro: carril, ancha, compacta y de lista). El lector
 * de pantalla lee la tarjeta entera como un botón y su nombre tapa los textos de adentro, así que el
 * nombre resume lo que muestra, como el de las agencias (`agencyAccessibilityLabel`): «Fin de semana
 * en Guatapé — 2 días, verificada RNT, Guatapé, 2 días / 1 noche, puntaje 4.5 con 6 reseñas,
 * $ 475.000 por persona, 22 cupos». Sin reseñas, «nueva, sin reseñas todavía» (la tarjeta dice
 * «Nueva»). [rntBadge]: la tarjeta muestra la insignia «Verificada RNT»; [spots]: el texto de su
 * insignia de cupos («22 cupos», «dom, 29 nov: 22 cupos»), si la lleva.
 */
export function planAccessibilityLabel(
  plan: Pick<Plan, 'title' | 'destination' | 'durationText' | 'isNew' | 'averageRating' | 'reviewsCount' | 'priceCop'>,
  { rntBadge = false, spots = null }: { rntBadge?: boolean; spots?: string | null } = {},
): string {
  const reviews = `${plan.reviewsCount} ${plan.reviewsCount === 1 ? 'reseña' : 'reseñas'}`;
  const score = plan.isNew ? 'nueva, sin reseñas todavía' : `puntaje ${plan.averageRating.toFixed(1)} con ${reviews}`;
  return [
    plan.title,
    rntBadge ? 'verificada RNT' : '',
    placeAndDuration(plan),
    score,
    `${formatCOP(plan.priceCop)} por persona`,
    spots ?? '',
  ]
    .filter((part) => part !== '')
    .join(', ');
}
