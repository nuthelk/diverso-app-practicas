import { useRouter, type Href } from 'expo-router';

import type { Plan } from '@/core';
// De `routes` directo (no del índice de `@/router`): el índice trae el guard, que depende de otras
// funcionalidades, y las tarjetas de `@/ui/components/plan` importan este módulo.
import { AppRoutes } from '@/router/routes';

import { forgetPlanPreview, rememberPlanPreview } from '../model/plan-preview';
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
 * Abre la ficha (`/plan/:id`) con `push`, así atrás vuelve a la lista y a su scroll. Es el único
 * punto de entrada. Con el [plan] que ya tiene quien abre (tarjetas, comparador), lo deja para que la
 * ficha lo pinte en el primer cuadro y pida el fresco en segundo plano (`model/plan-preview.ts`, L28). Donde
 * hay *container transform* (D-a, ver `planTransitionSupport`), además mide antes [photo] con
 * `measureInWindow` y deja el origen para que la foto crezca desde ahí. Sin [photo], sin medida o en
 * iOS, navega sin origen y la ficha entra con la animación por defecto. Solo con el id (reservas),
 * sin plan adelantado ni origen: la ficha carga como siempre.
 */
export function openPlan(router: OpenPlanRouter, plan: Plan, photo?: PlanPhotoRef | null): void;
export function openPlan(router: OpenPlanRouter, planId: string): void;
export function openPlan(router: OpenPlanRouter, target: Plan | string, photo?: PlanPhotoRef | null): void {
  const planId = typeof target === 'string' ? target : target.id;
  if (typeof target === 'string') forgetPlanPreview();
  else rememberPlanPreview(target);
  const rect = planTransitionSupport().transform ? measureNow(photo?.current as MeasurableNode | null | undefined) : null;
  if (rect === null) forgetOrigin();
  else rememberOrigin({ planId, rect, photo: photo ?? null });
  router.push(AppRoutes.plan(planId) as Href);
}

/** `openPlan` desde una tarjeta, con el router de la pantalla: el plan y la foto de la tarjeta. */
export function useOpenPlan(): (plan: Plan, photo?: PlanPhotoRef | null) => void {
  const router = useRouter();
  return (plan, photo) => openPlan(router, plan, photo);
}
