import { useRouter, type Href } from 'expo-router';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

// De `routes` directo (no del índice de `@/router`): el índice trae el guard, que depende de otras
// funcionalidades, y las tarjetas de `@/ui/components/plan` importan este módulo.
import { AppRoutes } from '@/router/routes';

/** Lo que se usa del router de Expo (`useRouter()` o el `router` imperativo). */
export interface OpenPlanRouter {
  push: (href: Href) => void;
}

/**
 * La foto de la tarjeta desde la que se abre la ficha: un `View` interno de la tarjeta (no el
 * botón, que se achica al presionar) con `collapsable={false}`, para que Android no lo aplane y
 * `measureInWindow` tenga un nodo nativo que medir.
 */
export type PlanPhotoRef = RefObject<ComponentRef<typeof View> | null>;

/**
 * Abre la ficha de [planId] (`/plan/:id`) con `push`, así atrás vuelve a la lista y a su scroll.
 * Es el único punto de entrada desde las tarjetas: en T5 solo navega; T10 mide [photo] con
 * `measureInWindow`, guarda el rectángulo como origen del *container transform* (D-a) y recién
 * entonces navega, sin que ninguna tarjeta cambie. Sin [photo] (comparador, reservas) la ficha
 * entra con la animación por defecto.
 */
export function openPlan(router: OpenPlanRouter, planId: string, photo?: PlanPhotoRef | null): void {
  void photo; // T10: origen del container transform.
  router.push(AppRoutes.plan(planId) as Href);
}

/** `openPlan` con el router de la pantalla. */
export function useOpenPlan(): (planId: string, photo?: PlanPhotoRef | null) => void {
  const router = useRouter();
  return (planId, photo) => openPlan(router, planId, photo);
}
