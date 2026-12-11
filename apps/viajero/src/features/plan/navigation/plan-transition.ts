import type { ComponentRef, RefObject } from 'react';
import { Platform, type View } from 'react-native';

import { screenOptions } from '@/ui/theme';

/**
 * *Container transform* de la tarjeta a la ficha (D-a): la foto de la tarjeta crece hasta ser la
 * foto de la ficha y, al volver, regresa a su lugar.
 *
 * Al tocar la tarjeta, `openPlan` mide su foto (`measureNow`) y deja el origen aquí
 * (`rememberOrigin`, en memoria como `features/bookings/navigation/between-screens.ts`); la ficha lo toma una
 * sola vez al montarse (`takeOrigin`) y anima con `containerTransformFrame`. Sin origen (comparador,
 * reservas, enlace directo o recarga web) la ficha entra con la entrada por defecto.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

/**
 * La foto de la tarjeta desde la que se abre la ficha: un `View` interno de la tarjeta (no el
 * botón, que se achica al presionar) con `collapsable={false}`, para que Android no lo aplane y
 * `measureInWindow` tenga un nodo nativo que medir.
 */
export type PlanPhotoRef = RefObject<ComponentRef<typeof View> | null>;

/**
 * Dónde estaba la foto de la tarjeta al abrir la ficha de [planId]. Su imagen ya no viaja aquí
 * (hasta L28, `photoUri`, que pintaba un marcador de carga): la tarjeta deja el plan entero
 * (`model/plan-preview.ts`) y la ficha crece con su propia galería desde el primer cuadro.
 */
export interface PlanOrigin {
  planId: string;
  /** La foto en la ventana al tocarla. */
  rect: Rect;
  /** La foto misma, para volver a medirla al volver (la lista sigue montada debajo de la ficha). */
  photo: PlanPhotoRef | null;
}

let pending: PlanOrigin | null = null;

export function rememberOrigin(origin: PlanOrigin): void {
  pending = origin;
}

export function forgetOrigin(): void {
  pending = null;
}

/**
 * El origen guardado si es el de [planId] (y lo consume: se lee una sola vez). Otra ficha lo
 * descarta, así un origen viejo nunca anima una apertura que no vino de esa tarjeta.
 */
export function takeOrigin(planId: string): PlanOrigin | null {
  const origin = pending;
  pending = null;
  return origin?.planId === planId ? origin : null;
}

/** El origen pendiente si es el de [planId], SIN consumirlo (para decidir la presentación de la ruta). */
export function peekOrigin(planId: string): PlanOrigin | null {
  return pending?.planId === planId ? pending : null;
}

/**
 * La presentación ya decidida de cada instancia de la ficha, por clave de ruta y plan. Las claves de
 * Expo Router salen de un contador del estado del Stack (`plan/[id]:0-7`): no se repiten mientras viva
 * la app, y el plan en la clave cubre igual un estado del Stack que se rearme.
 */
const presentations = new Map<string, boolean>();
/** Tope de decisiones recordadas: cada una es una ficha abierta en la sesión; las viejas ya no se piden. */
const MAX_PRESENTATIONS = 100;

/**
 * Si la instancia [routeKey] de la ficha de [planId] se presenta con *container transform*
 * (`transparentModal`): solo si se abrió desde una tarjeta, o sea si al pedir sus opciones por PRIMERA
 * vez hay un origen pendiente para ese plan (`peekOrigin`: la ficha lo consume después, al montarse).
 * La decisión queda fija para esa instancia: el Stack re-evalúa las opciones (foco, checkout encima,
 * atrás…) cuando el origen ya se consumió, y pasar de `transparentModal` a card haría que
 * react-native-screens re-presente la pantalla. No lee el estado de navegación.
 */
export function planPresentsWithTransform(routeKey: string, planId: string, os: typeof Platform.OS = Platform.OS): boolean {
  const key = `${routeKey}|${planId}`;
  const decided = presentations.get(key);
  if (decided !== undefined) return decided;
  const withTransform = planTransitionSupport(os).transform && peekOrigin(planId) !== null;
  if (presentations.size >= MAX_PRESENTATIONS) {
    const oldest = presentations.keys().next().value;
    if (oldest !== undefined) presentations.delete(oldest);
  }
  presentations.set(key, withTransform);
  return withTransform;
}

/** Olvida las presentaciones decididas (pruebas). */
export function forgetPlanPresentations(): void {
  presentations.clear();
}

// ---------------------------------------------------------------------------------------------
// Corte por plataforma: el ÚNICO lugar que decide qué hace cada una.
// ---------------------------------------------------------------------------------------------

export interface PlanTransitionSupport {
  /** La ficha es un `transparentModal` y crece desde la tarjeta. */
  transform: boolean;
  /**
   * El «atrás» del usuario sobre la ficha (botón y back de Android) espera la animación de vuelta y
   * recién entonces navega. Nada más se frena (ver `useContainerTransform`).
   */
  animatedReturn: boolean;
}

/**
 * - Android: todo (spike de T10: checkout sobre el `transparentModal` y el back con la hoja abierta).
 * - web: crece al entrar; la vuelta es instantánea: el atrás del navegador no puede esperar a una
 *   animación (y el botón de la ficha haría distinto que él).
 * - iOS: plan B de R1, pendiente de validar en un iOS real: card normal con la entrada por defecto.
 *   Habilitarlo es cambiar la línea de `'ios'`.
 */
export function planTransitionSupport(os: typeof Platform.OS = Platform.OS): PlanTransitionSupport {
  switch (os) {
    case 'ios':
      return { transform: false, animatedReturn: false };
    case 'web':
      return { transform: true, animatedReturn: false };
    default:
      return { transform: true, animatedReturn: true };
  }
}

/**
 * Opciones de la ruta `plan/[id]` en el Stack raíz. Abierta desde una tarjeta ([withTransform], ver
 * `planPresentsWithTransform`): `transparentModal` (la lista queda montada debajo y se ve mientras la
 * foto crece), sin animación nativa (la hace Reanimated), sin gesto (la vuelta también es nuestra) y
 * con fondo transparente. Sin tarjeta (enlace directo, comparador, reservas, recarga) y siempre en
 * iOS: una card con fundido nativo y la entrada por defecto adentro, como el plan B. Una ficha abierta
 * desde una tarjeta nunca es la primera de la pila, así que nunca es un `transparentModal` sin nada debajo.
 */
export function planScreenOptions(os: typeof Platform.OS = Platform.OS, { withTransform = false }: { withTransform?: boolean } = {}) {
  if (!planTransitionSupport(os).transform || !withTransform) return { presentation: 'card' as const, ...screenOptions.fadeThrough };
  return {
    presentation: 'transparentModal' as const,
    animation: 'none' as const,
    gestureEnabled: false,
    contentStyle: { backgroundColor: 'transparent' },
  };
}

// ---------------------------------------------------------------------------------------------
// Medir y animar.
// ---------------------------------------------------------------------------------------------

/** Lo que se usa de un nodo para medirlo: el `View` de RN (nativo o web) o un doble de prueba. */
export interface MeasurableNode {
  measureInWindow?: (callback: (x: number, y: number, width: number, height: number) => void) => void;
  getBoundingClientRect?: () => { left: number; top: number; width: number; height: number };
}

function validRect(x: number, y: number, width: number, height: number): Rect | null {
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  return { x, y, width, height };
}

/**
 * El rectángulo de [node] en la ventana, YA (sin esperar a otro cuadro): `measureInWindow`
 * responde en el acto en Fabric; en web responde después, así que ahí se usa
 * `getBoundingClientRect` (relativo a la ventana, que es la de la app). null si no se pudo.
 */
export function measureNow(node: MeasurableNode | null | undefined): Rect | null {
  if (node == null) return null;
  let rect: Rect | null = null;
  let answered = false;
  node.measureInWindow?.((x, y, width, height) => {
    if (answered) return;
    answered = true;
    rect = validRect(x, y, width, height);
  });
  if (!answered && typeof node.getBoundingClientRect === 'function') {
    answered = true;
    const r = node.getBoundingClientRect();
    rect = validRect(r.left, r.top, r.width, r.height);
  }
  return rect;
}

/** La parte de [rect] dentro de la ventana; null si quedó fuera (worklet). */
export function visibleRect(rect: Rect, window: Size): Rect | null {
  'worklet';
  const left = Math.max(0, rect.x);
  const top = Math.max(0, rect.y);
  const right = Math.min(window.width, rect.x + rect.width);
  const bottom = Math.min(window.height, rect.y + rect.height);
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Radio de la foto de la tarjeta, donde empieza el recorte (`round 20px` del mockup). */
export const CARD_PHOTO_RADIUS = 20;

/** La foto de la ficha cuando la animación está en 1: a todo el ancho, en [top] (negativo si se scrolleó). */
export interface HeroBox {
  top: number;
  height: number;
}

/**
 * Un cuadro del *container transform*: un recorte (`overflow: hidden`) en [x, y] de [width] ×
 * [height] con [borderRadius], y dentro la ficha entera (del tamaño de la ventana, con origen
 * arriba a la izquierda) trasladada [translateX]/[translateY] RELATIVO al recorte y escalada [scale].
 */
export interface ContainerTransformFrame {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius: number;
  translateX: number;
  translateY: number;
  scale: number;
}

function lerp(from: number, to: number, t: number): number {
  'worklet';
  return from + (to - from) * t;
}

/**
 * El cuadro de [progress] (0 = la tarjeta, 1 = la ficha; ya con la curva aplicada) para la foto de
 * la tarjeta en [origin] y la de la ficha en [hero], en una ventana de [window]. La cuenta del
 * mockup (`FinalExplorar`, `origin()`): el recorte va del rectángulo VISIBLE de la tarjeta (radio 20)
 * a la ventana (radio 0); la ficha escala `s = máx(w/W, h/alto de la foto)` (la foto cubre la
 * tarjeta) con el centro de su foto sobre el de la tarjeta, y escala y traslación vuelven a 1 y 0 por
 * separado, como interpola CSS `translate() scale()`. Pura y worklet: corre en `useAnimatedStyle`.
 */
export function containerTransformFrame(origin: Rect, window: Size, hero: HeroBox, progress: number): ContainerTransformFrame {
  'worklet';
  const t = progress;
  const s0 = Math.max(origin.width / window.width, origin.height / hero.height);
  const tx0 = origin.x + origin.width / 2 - (window.width / 2) * s0;
  const ty0 = origin.y + origin.height / 2 - (hero.top + hero.height / 2) * s0;
  const from = visibleRect(origin, window) ?? origin;
  const x = lerp(from.x, 0, t);
  const y = lerp(from.y, 0, t);
  return {
    x,
    y,
    width: lerp(from.width, window.width, t),
    height: lerp(from.height, window.height, t),
    borderRadius: lerp(CARD_PHOTO_RADIUS, 0, t),
    translateX: lerp(tx0, 0, t) - x,
    translateY: lerp(ty0, 0, t) - y,
    scale: lerp(s0, 1, t),
  };
}
