import type { Plan } from '@/core';

/**
 * El plan que ya tenía la tarjeta al abrir su ficha (L28). `catalog.search` y `catalog.planDetail`
 * traen la MISMA fila (`*, agencies(*), plan_dates(*)`): la ficha lo pinta en el primer cuadro, sin
 * esqueleto, y pide el fresco en segundo plano (cupos y fechas de ahora, y las reseñas).
 *
 * `openPlan` lo deja antes de navegar y la ficha lo toma una sola vez al montarse, como el origen del
 * *container transform* (`navigation/plan-transition.ts`) y la reserva adelantada de «Mis reservas»
 * (`bookings/navigation/between-screens.ts`). Estado de módulo, pequeño y consumible.
 */

let pending: Plan | null = null;

export function rememberPlanPreview(plan: Plan): void {
  pending = plan;
}

export function forgetPlanPreview(): void {
  pending = null;
}

/**
 * El plan adelantado si es el de [planId] (y lo consume: se lee una sola vez). Otra ficha lo descarta:
 * un plan viejo nunca se pinta en una apertura que no vino de su tarjeta.
 */
export function takePlanPreview(planId: string): Plan | null {
  const plan = pending;
  pending = null;
  return plan?.id === planId ? plan : null;
}
