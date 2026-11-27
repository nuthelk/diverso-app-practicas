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
