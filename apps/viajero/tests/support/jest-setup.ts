/**
 * `setupFiles` de Jest (corre antes de cada archivo de prueba, después del setup de jest-expo).
 *
 * - Gesture Handler 3: sus mocks oficiales (módulo nativo, botones, detector de gestos).
 * - Reanimated 4: `setUpTests()` registra `toHaveAnimatedStyle`/`toHaveAnimatedProps` y fija el
 *   cuadro a 60 fps; con `jest.useFakeTimers()` las animaciones avanzan con el reloj falso. Funciona
 *   porque `jest-resolver.js` hace que worklets use su implementación JS (sin módulo nativo).
 *
 * - AsyncStorage: su mock oficial (en memoria). `AppRoot` monta el aviso de versión nueva, que lee de
 *   AsyncStorage qué versión se pospuso; sin el mock, el módulo nativo es null y la app no arranca.
 *
 * Las pruebas que montan rutas con `expo-router/testing-library` reemplazan Reanimated por su mock
 * (`react-native-reanimated/mock`): ahí las animaciones terminan al instante.
 */
import 'react-native-gesture-handler/jestSetup';
import { setUpTests } from 'react-native-reanimated';

setUpTests();

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
