import type { Href } from 'expo-router';

import type { Plan } from '@/core';
// De `routes` directo (no del índice de `@/router`, que trae el guard).
import { AppRoutes } from '@/router/routes';

/**
 * El `extra` de go_router para `/comparar` (Expo Router no lo tiene): el catálogo deja aquí los
 * planes que ya tiene en memoria justo antes de navegar y el comparador los lee al montarse. Solo
 * evitan la espera: el comparador los usa únicamente si son EXACTAMENTE los ids de la URL y en el
 * mismo orden (gotcha 5); si no (recarga, deep link, otra selección), carga por id. Vive en
 * memoria: una recarga lo pierde, igual que el `extra`.
 */
let lastPlans: readonly Plan[] | null = null;

export function setPlansToCompare(plans: readonly Plan[]): void {
  lastPlans = plans;
}

export function plansToCompare(): readonly Plan[] | null {
  return lastPlans;
}

/**
 * «Comparar (n)» de una bandeja (Explorar o una lista de planes): deja [plans] en memoria y abre
 * `/comparar?ids=…` con sus ids, en el orden en que se eligieron.
 */
export function openComparator(router: { push: (href: Href) => void }, plans: readonly Plan[]): void {
  setPlansToCompare(plans);
  router.push(AppRoutes.comparePlans(plans.map((p) => p.id)) as Href);
}

/** Para tests. */
export function forgetPlansToCompare(): void {
  lastPlans = null;
}
