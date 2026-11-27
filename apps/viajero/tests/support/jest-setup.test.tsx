import { act, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { getAnimatedStyle } from './reanimated';

/**
 * El entorno de Jest corre Reanimated 4 de verdad (`setUpTests()` con temporizadores falsos) y Gesture
 * Handler 3 con sus mocks (`jestSetup`): `tests/support/jest-setup.ts` y `jest-resolver.js` (R3 del
 * plan). Si esto se rompe, las pruebas de movimiento no sirven.
 */
function Slider({ to }: { to: number }) {
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withTiming(to, { duration: 400, easing: Easing.linear }));
  }, [x, to]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return <Animated.View testID="slider" style={style} />;
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('Reanimated anima con el reloj falso de Jest y deja leer el estilo a mitad de camino', async () => {
  await render(<Slider to={100} />);

  await act(async () => {
    jest.advanceTimersByTime(200);
  });
  const [{ translateX }] = getAnimatedStyle(screen.getByTestId('slider')).transform as { translateX: number }[];
  expect(translateX).toBeGreaterThan(30);
  expect(translateX).toBeLessThan(70);

  await act(async () => {
    jest.advanceTimersByTime(400);
  });
  expect(screen.getByTestId('slider')).toHaveAnimatedStyle({ transform: [{ translateX: 100 }] });
});

test('GestureHandlerRootView monta a sus hijos', async () => {
  await render(
    <GestureHandlerRootView testID="gesture-root" style={{ flex: 1 }}>
      <Text>hola</Text>
    </GestureHandlerRootView>,
  );
  expect(screen.getByTestId('gesture-root')).toBeOnTheScreen();
  expect(screen.getByText('hola')).toBeOnTheScreen();
});
