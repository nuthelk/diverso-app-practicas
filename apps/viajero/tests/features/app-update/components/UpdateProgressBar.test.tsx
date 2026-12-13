import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { UpdateProgressBar } from '@/features/app-update/components/UpdateProgressBar';
import { darkPalette, lightPalette } from '@/ui/theme';

import { advanceTime, getAnimatedStyle } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * La barra de la actualización: con un porcentaje real (la descarga) o sin él (la instalación, que
 * hace Android y la app no puede medir): ahí un tramo recorre la pista y no se dice ningún número.
 */
const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const hidden = { includeHiddenElements: true };
const left = () => Number.parseFloat(String(getAnimatedStyle(screen.getByTestId('update-progress-sweep', hidden)).left));

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each([
  ['claro', 'light', lightPalette],
  ['oscuro', 'dark', darkPalette],
] as const)('con porcentaje: la barra se llena hasta ahí y lo dice al lector de pantalla (%s)', async (_name, mode, p) => {
  await renderWithTheme(<UpdateProgressBar label="Descargando… 42%" percent={42} />, { mode });

  const bar = screen.getByRole('progressbar', { name: 'Descargando… 42%' });
  expect(bar.props.accessibilityValue).toMatchObject({ min: 0, max: 100, now: 42 });
  expect(flat(bar).backgroundColor).toBe(p.tonal);
  expect(flat(screen.getByTestId('update-progress-fill', hidden))).toMatchObject({ width: '42%', backgroundColor: p.ink });
});

test('sin porcentaje: un tramo se mueve en bucle y no se inventa ningún valor', async () => {
  await renderWithTheme(<UpdateProgressBar label="Instalando…" percent={null} />);

  const bar = screen.getByRole('progressbar', { name: 'Instalando…' });
  expect(bar.props.accessibilityValue?.now).toBeUndefined();
  expect(bar.props.accessibilityState).toMatchObject({ busy: true });

  const start = left();
  await advanceTime(400);
  const middle = left();
  expect(middle).toBeGreaterThan(start);
  await advanceTime(400);
  expect(left()).toBeGreaterThan(middle);
  // Sigue en bucle: mucho después todavía se mueve.
  await advanceTime(5000);
  const later = left();
  await advanceTime(200);
  expect(left()).not.toBe(later);
});

test('con «Reducir movimiento» la barra sin porcentaje queda llena y quieta', async () => {
  enableReduceMotion();
  await renderWithTheme(<UpdateProgressBar label="Instalando…" percent={null} />);
  await settleReduceMotion();

  expect(screen.getByRole('progressbar', { name: 'Instalando…' })).toBeOnTheScreen();
  expect(flat(screen.getByTestId('update-progress-fill', hidden)).width).toBe('100%');
  expect(screen.queryByTestId('update-progress-sweep', hidden)).toBeNull();
});
