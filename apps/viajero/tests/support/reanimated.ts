import { act } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';

/**
 * Utilidades de Jest de Reanimated con sus tipos reales. TypeScript resuelve `react-native-reanimated`
 * a sus tipos web, donde `getAnimatedStyle` y compañía son stubs sin argumentos y no existe el
 * matcher `toHaveAnimatedStyle`; los tipos de verdad (y la declaración global del matcher) están en
 * la variante `.native`, que es la que corre en Jest. En ejecución es el mismo módulo.
 */
type NativeJestUtils = typeof import('react-native-reanimated/lib/typescript/jestUtils/index.native');

const jestUtils = Reanimated as unknown as NativeJestUtils;

export const getAnimatedStyle = jestUtils.getAnimatedStyle;
export const advanceAnimationByTime = jestUtils.advanceAnimationByTime;

/**
 * Avanza el reloj falso [ms] dentro de `act` (las animaciones de Reanimated corren con él y lo que
 * agenden para React, como `scheduleOnRN`, se vacía antes de volver). Pide `jest.useFakeTimers()`.
 * `advanceAnimationByTime` de Reanimated está deprecada en 4.7 («use jest.advanceTimersByTime»).
 */
export async function advanceTime(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

/** Valor de una transformación del estilo animado de [element] (`scale`, `translateX`…). */
export function animatedTransform(element: Parameters<typeof getAnimatedStyle>[0], key: string): number | undefined {
  const transform = (getAnimatedStyle(element).transform ?? []) as Record<string, number>[];
  return transform.find((t) => key in t)?.[key];
}
