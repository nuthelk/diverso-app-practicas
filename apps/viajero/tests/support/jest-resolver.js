/**
 * Resolver de Jest: el de `@react-native/jest-preset` (el que trae jest-expo) más el que publica
 * Reanimated (`react-native-reanimated/jest/resolver`), que hace que worklets y algunas piezas de
 * Reanimated resuelvan a su implementación JS. Sin eso, importar Reanimated en Jest revienta al
 * construir el módulo nativo de worklets (`loadUnpackersWithCode` de undefined).
 *
 * Gesture Handler 3 instala sus «UI runtime bindings» llamando a `getUIRuntimeHolder()` de worklets,
 * que en la implementación JS lanza «not supported on web» (en una microtarea: la prueba falla al
 * final). Su variante `.web` es un no-op: se usa esa, igual que Reanimated hace con las suyas.
 */
const reactNativeResolver = require('@react-native/jest-preset/jest/resolver');
const reanimatedResolver = require('react-native-reanimated/jest/resolver');

const GESTURE_HANDLER_WEB_ONLY = new Set(['./installUIRuntimeBindings']);

module.exports = (request, options) => {
  if (GESTURE_HANDLER_WEB_ONLY.has(request) && options.basedir.includes('react-native-gesture-handler')) {
    return options.defaultResolver(`${request}.web`, options);
  }
  return reanimatedResolver(request, {
    ...options,
    defaultResolver: (path, nested) =>
      reactNativeResolver(path, { ...nested, defaultResolver: options.defaultResolver }),
  });
};
