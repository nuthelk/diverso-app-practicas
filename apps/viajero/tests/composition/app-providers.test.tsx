import { act, render, screen, within } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { AppProviders } from '@/composition/AppRoot';

import { testDependencies } from '../support/test-dependencies';

// Sin el módulo nativo, SafeAreaProvider no pinta a sus hijos hasta medir: su mock da métricas fijas.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

/**
 * Los gestos de Gesture Handler (arrastrar una hoja para cerrarla, D-c) solo funcionan dentro de un
 * `GestureHandlerRootView`: va en la raíz, alrededor de todos los providers, y ocupa la pantalla.
 */
test('AppProviders monta todo dentro de un GestureHandlerRootView a pantalla completa', async () => {
  await render(
    <AppProviders dependencies={testDependencies()}>
      <Text>contenido</Text>
    </AppProviders>,
  );
  await act(async () => {});

  const root = screen.getByTestId('gesture-root');
  expect(StyleSheet.flatten(root.props.style)).toMatchObject({ flex: 1 });
  expect(within(root).getByText('contenido')).toBeOnTheScreen();
});
