import { act } from '@testing-library/react-native';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import type { ReactElement } from 'react';
import { Dimensions } from 'react-native';

import { DependenciesProvider, type Dependencies } from '@/composition';
import { TAB_BAR_HEIGHT } from '@/features/shell/use-tab-bar-clearance';
import type { ThemeMode } from '@/ui/theme';

import { testDependencies } from './test-dependencies';
import { renderWithTheme } from '../ui/support/render-with-theme';

/**
 * Monta una pantalla suelta (sin router) con el tema y la raíz de composición: el
 * `Provider<X>.value(...) + MaterialApp(home: …)` de los tests de vistas de Flutter.
 * Para la navegación usar `fakeRouter` (ver `fake-expo-router.ts`).
 *
 * Las pestañas usan `useTabBarClearance()`, que lee el alto que informa la barra flotante: aquí se
 * da el de la píldora (64), como si la vista estuviera dentro de `(tabs)` con la barra ya medida. A
 * las demás pantallas no les cambia nada.
 */
export function renderScreen(
  ui: ReactElement,
  { dependencies = testDependencies(), mode = 'light' }: { dependencies?: Dependencies; mode?: ThemeMode } = {},
) {
  return renderWithTheme(
    <BottomTabBarHeightContext.Provider value={TAB_BAR_HEIGHT}>
      <DependenciesProvider dependencies={dependencies}>{ui}</DependenciesProvider>
    </BottomTabBarHeightContext.Provider>,
    { mode },
  );
}

const originalWindow = Dimensions.get('window');

/** Tamaño de la ventana (`tester.view.physicalSize` con `devicePixelRatio = 1`). */
export async function setWindowSize(width: number, height = 1000) {
  const windowSize = { width, height, scale: 1, fontScale: 1 };
  await act(async () => {
    Dimensions.set({ window: windowSize, screen: windowSize });
  });
}

export async function restoreWindowSize() {
  await act(async () => {
    Dimensions.set({ window: originalWindow, screen: originalWindow });
  });
}
