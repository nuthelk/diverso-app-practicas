import { useRouter, type Href } from 'expo-router';

// De `routes` directo (no del índice de `@/router`): el índice trae el guard, que depende de otras
// funcionalidades, y las tarjetas de `@/ui/components/plan` importan este módulo.
import { AppRoutes } from '@/router/routes';

import {
  forgetOrigin,
  measureNow,
  planTransitionSupport,
  rememberOrigin,
  type MeasurableNode,
  type PlanPhotoRef,
} from './plan-transition';

export type { PlanPhotoRef } from './plan-transition';

/** Lo que se usa del router de Expo (`useRouter()` o el `router` imperativo). */
export interface OpenPlanRouter {
  push: (href: Href) => void;
}

/**
 * Abre la ficha de [planId] (`/plan/:id`) con `push`, así atrás vuelve a la lista y a su scroll.
 * Es el único punto de entrada desde las tarjetas. Donde hay *container transform* (D-a, ver
 * `planTransitionSupport`) mide antes [photo] con `measureInWindow` y deja el origen (con
 * [photoUri], que la ficha pinta mientras carga) para que la foto crezca desde ahí. Sin [photo]
 * (comparador, reservas), sin medida o en iOS, navega sin origen y la ficha entra con la animación
 * por defecto.
 */
export function openPlan(router: OpenPlanRouter, planId: string, photo?: PlanPhotoRef | null, photoUri: string | null = null): void {
  const rect = planTransitionSupport().transform ? measureNow(photo?.current as MeasurableNode | null | undefined) : null;
  if (rect === null) forgetOrigin();
  else rememberOrigin({ planId, rect, photoUri, photo: photo ?? null });
  router.push(AppRoutes.plan(planId) as Href);
}

/** `openPlan` con el router de la pantalla. */
export function useOpenPlan(): (planId: string, photo?: PlanPhotoRef | null, photoUri?: string | null) => void {
  const router = useRouter();
  return (planId, photo, photoUri) => openPlan(router, planId, photo, photoUri);
}
