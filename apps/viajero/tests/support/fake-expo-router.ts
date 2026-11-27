import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Reemplazo de `expo-router` para probar una pantalla SIN montar el router (las pruebas de rutas
 * usan `renderRouter` de `expo-router/testing-library`). Uso, en el archivo de test:
 *
 *   jest.mock('expo-router', () => require('<ruta>/support/fake-expo-router'));
 *
 * y luego `fakeRouter.push` etc. son `jest.fn()` para comprobar a dónde navega la pantalla.
 * Solo trae lo que usan las vistas (las rutas de `src/app` no se montan con este doble).
 */

/** Una acción de navegación (lo que `usePreventRemove` le pasa a su callback). */
export interface FakeNavigationAction {
  type: string;
}

type PreventRemoveCallback = (event: { data: { action: FakeNavigationAction }; repeat: () => void }) => void;

/**
 * `usePreventRemove` sin navegador: la pantalla montada registra si bloquea su salida. Atrás
 * (`fakeRouter.back()` o `leaveScreen()`, que hace de back de Android) pasa por aquí: si está
 * bloqueada se llama a su callback y la salida recién se hace cuando la pantalla llama a `repeat`.
 * Las salidas hechas quedan en `fakeRemoval.performed`.
 */
export const fakeRemoval = {
  prevented: false,
  callback: null as PreventRemoveCallback | null,
  performed: jest.fn<void, [FakeNavigationAction]>(),
};

/** La pantalla intenta salir con [action] (por defecto `GO_BACK`: «Volver» o el back de Android). */
export function leaveScreen(action: FakeNavigationAction = { type: 'GO_BACK' }) {
  const callback = fakeRemoval.prevented ? fakeRemoval.callback : null;
  if (callback === null) {
    fakeRemoval.performed(action);
    return;
  }
  callback({
    data: { action },
    repeat: () => {
      fakeRemoval.prevented = false;
      fakeRemoval.performed(action);
    },
  });
}

export const fakeRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  navigate: jest.fn(),
  back: jest.fn(() => leaveScreen({ type: 'GO_BACK' })),
  dismissAll: jest.fn(),
  canGoBack: jest.fn(() => false),
  canDismiss: jest.fn(() => false),
  setParams: jest.fn(),
};

/** Deja `fakeRouter` como recién creado (llamar en `beforeEach`). */
export function resetFakeRouter() {
  for (const fn of Object.values(fakeRouter)) fn.mockClear();
  fakeRouter.canGoBack.mockImplementation(() => false);
  fakeRouter.canDismiss.mockImplementation(() => false);
  fakeRemoval.performed.mockClear();
}

export const router = fakeRouter;
export const useRouter = () => fakeRouter;
export const useCanGoBack = () => fakeRouter.canGoBack();

/** Sin navegador no hay foco: la pantalla está «enfocada» mientras esté montada. */
export function useFocusEffect(effect: () => void | (() => void)) {
  useEffect(effect, [effect]);
}

/** Como el de expo-router: mientras [preventRemove], atrás llama a [callback] en vez de salir. */
export function usePreventRemove(preventRemove: boolean, callback?: PreventRemoveCallback) {
  const latest = useRef(callback);
  useLayoutEffect(() => {
    latest.current = callback;
  });
  useLayoutEffect(() => {
    fakeRemoval.prevented = preventRemove;
    fakeRemoval.callback = (event) => latest.current?.(event);
    return () => {
      fakeRemoval.prevented = false;
      fakeRemoval.callback = null;
    };
  }, [preventRemove]);
  return () => {
    fakeRemoval.prevented = false;
  };
}
