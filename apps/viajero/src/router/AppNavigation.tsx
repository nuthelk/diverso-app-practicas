import { Stack, useRouter, type Href, type NativeStackNavigationOptions } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';

import { useSession } from '@/features/auth/view-models/SessionProvider';
import { useClearComparedOnSessionChange } from '@/features/catalog/compare-selection';
import { useConsent } from '@/features/legal/view-models/ConsentProvider';
import type { ConsentState } from '@/features/legal/view-models/consent-view-model';
import { planPresentsWithTransform, planScreenOptions } from '@/features/plan/plan-transition';
import { screenOptions, useTheme } from '@/ui/theme';

import { StickyScreenLayout } from './StickyScreenLayout';
import { isScreenVisible, isStickyScreen, routeLocation, sessionRedirect } from './session-redirect';
import { useLocation } from './location';

/**
 * Aplica el guard (`redirect` de go_router): con la ubicación global (path + query) calcula
 * `sessionRedirect` y, si hay destino, reemplaza la pila por él. Reemplaza la pila entera (como
 * `go`): así al salir de la sesión no queda nada protegido debajo del login.
 */
function useGuard({
  appReady,
  hasSession,
  consent,
  holdAuthScreen,
}: {
  appReady: boolean;
  hasSession: boolean;
  consent: ConsentState;
  holdAuthScreen: boolean;
}) {
  const router = useRouter();
  // Privado/inestable en Expo Router, pero es la única API que da la URL con su query: el
  // `desde` de `/consentimiento` debe conservarla (`/comparar?ids=a,b`).
  const location = useLocation();
  const target = appReady ? sessionRedirect({ hasSession, consent, location, holdAuthScreen }) : null;

  useEffect(() => {
    if (target === null) return;
    if (router.canDismiss()) router.dismissAll();
    router.replace(target as Href);
  }, [target, router]);
}

/**
 * Tabla de rutas de la app (`app_router.dart`): el Stack raíz con las transiciones de §1.4
 * (fade-through en login, consentimiento, pestañas y resultado del pago; zoom en la confirmación;
 * shared-axis horizontal en los flujos, que es lo que queda por defecto) y el guard de sesión y
 * consentimiento.
 *
 * El guard tiene dos partes porque en Expo Router no hay un `redirect` que corra ANTES de
 * construir la pantalla:
 * 1. `screenLayout`: cada pantalla del stack se monta solo si `isScreenVisible` (el redirect no la
 *    sacaría de su ubicación). Mientras tanto se pinta el fondo vacío: una pantalla protegida no
 *    se monta ni carga datos con el consentimiento verificando/pendiente/error (gotcha 3), tampoco
 *    las que quedan debajo en la pila.
 * 2. `useGuard`: navega al destino de `sessionRedirect`.
 *
 * Las dos reciben la pausa de la pantalla de acceso (`session.holdAuthScreen`, D-l): mientras dura,
 * el login sigue montado y nadie lo saca aunque ya haya sesión. Y las pantallas sin datos protegidos
 * de las que el guard saca al usuario (el login, el registro y el consentimiento: `isStickyScreen`),
 * una vez a la vista, no pasan al fondo vacío cuando el guard las saca (`StickyScreenLayout`): la
 * pantalla siguiente entra con su transición encima de ellas, sin cuadros vacíos.
 *
 * [ready]: fuentes cargadas. Hasta entonces, y mientras se lee la sesión guardada, no se monta
 * ninguna pantalla (la splash sigue visible).
 */
/**
 * Transición de cada ruta del stack raíz (las demás: sharedAxisX). La ficha del plan depende de la
 * plataforma (`planScreenOptions`: `transparentModal` para el *container transform*, o card en iOS).
 */
const OPTIONS_BY_ROUTE = {
  login: screenOptions.fadeThrough,
  // `PopScope(canPop: false)`: sin gesto atrás en iOS (el botón de Android lo bloquea la vista).
  consentimiento: { ...screenOptions.fadeThrough, gestureEnabled: false },
  '(tabs)': screenOptions.fadeThrough,
  'pago/resultado': screenOptions.fadeThrough,
  'reserva/[bookingId]': screenOptions.zoomIn,
};
type RouteOptions = (typeof OPTIONS_BY_ROUTE)[keyof typeof OPTIONS_BY_ROUTE];
const routeOptions = (name: string): RouteOptions | undefined => (OPTIONS_BY_ROUTE as Record<string, RouteOptions>)[name];

/**
 * Opciones de la pantalla [routeName] del Stack raíz en [os]. Todas son cards EXPLÍCITAS: sin
 * `presentation`, una ruta empujada sobre un modal se presenta como modal (y Expo Router avisa), y
 * checkout se empuja sobre la ficha, que puede ser un `transparentModal`. [withTransform]: la ficha
 * se abrió desde una tarjeta (ver `planScreenOptions`).
 */
export function stackScreenOptions(
  routeName: string,
  pageBackground: string,
  os: typeof Platform.OS = Platform.OS,
  { withTransform = false }: { withTransform?: boolean } = {},
): NativeStackNavigationOptions {
  return {
    headerShown: false,
    contentStyle: { backgroundColor: pageBackground },
    presentation: 'card',
    ...screenOptions.sharedAxisX,
    ...(routeName === 'plan/[id]' ? planScreenOptions(os, { withTransform }) : routeOptions(routeName)),
  };
}

/**
 * El `screenOptions` del Stack raíz: [stackScreenOptions] con la presentación de cada ficha decidida
 * una vez por instancia (`planPresentsWithTransform`, por `route.key`). No lee el estado de
 * navegación: hacerlo durante el render avisa («navigation.getState() was called during render») y
 * puede dar un valor viejo.
 */
export function rootScreenOptions(pageBackground: string, os: typeof Platform.OS = Platform.OS) {
  // `navigation` llega (el Stack la pasa) pero no se usa a propósito.
  return ({ route }: { route: { key?: string; name: string; params?: object }; navigation?: unknown }) => {
    const planId = (route.params as { id?: unknown } | undefined)?.id;
    const withTransform =
      route.name === 'plan/[id]' && route.key !== undefined && typeof planId === 'string' && planPresentsWithTransform(route.key, planId, os);
    return stackScreenOptions(route.name, pageBackground, os, { withTransform });
  };
}

export function AppNavigation({ ready }: { ready: boolean }) {
  const theme = useTheme();
  const session = useSession();
  const { state: consentState } = useConsent();
  const appReady = ready && !session.loading;
  const hasSession = session.userId !== null;
  const { holdAuthScreen } = session;

  useGuard({ appReady, hasSession, consent: consentState, holdAuthScreen });
  // La selección para comparar dura lo que la sesión (su única dueña): se vacía al salir o cambiar de usuario.
  useClearComparedOnSessionChange(session.userId);

  return (
    <>
      <Stack
        // Opciones por nombre de ruta, sin lista de Stack.Screen: declararlas en otro orden que el
        // canónico de Expo Router despachaba ROUTE_NAMES_CHANGED en cada arranque (error rojo).
        screenOptions={rootScreenOptions(theme.pageBackground)}
        screenLayout={({ route, children }) => {
          const params = route.params as Record<string, unknown> | undefined;
          const visible =
            appReady && isScreenVisible({ hasSession, consent: consentState, routeName: route.name, params, holdAuthScreen });
          const placeholder = <View style={{ flex: 1, backgroundColor: theme.pageBackground }} />;
          if (isStickyScreen(routeLocation(route.name, params))) {
            return (
              <StickyScreenLayout visible={visible} placeholder={placeholder}>
                {children}
              </StickyScreenLayout>
            );
          }
          return visible ? children : placeholder;
        }}
      />
      <StatusBar style={theme.brightness === 'dark' ? 'light' : 'dark'} />
    </>
  );
}
