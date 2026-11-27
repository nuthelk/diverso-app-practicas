import { act, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { SnackbarHost, SNACKBAR_DURATION_MS, showSnackbar, hideSnackbar } from '@/features/shared/snackbar';
import { lightPalette, SnackbarDurations } from '@/ui/theme';

import { renderWithTheme } from '../../ui/support/render-with-theme';
import { rawText } from '../../support/raw-text';

jest.mock('expo-router', () => require('../../support/fake-expo-router'));

/**
 * Aviso flotante de toda la app (el SnackBar de Flutter) con el dibujo Niebla: 3,8 s (3,2 s el corto,
 * S2), uno nuevo reemplaza al anterior.
 */

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  hideSnackbar();
  jest.useRealTimers();
});

test('sin aviso no pinta nada; con aviso lo anuncia como alerta', async () => {
  await renderWithTheme(<SnackbarHost />);
  expect(screen.queryByTestId('snackbar')).toBeNull();

  await act(async () => showSnackbar('Hola'));

  expect(screen.getByText('Hola')).toBeOnTheScreen();
  expect(screen.getByRole('alert')).toBeOnTheScreen();
});

test('un monto o porcentaje del aviso no se separa de su signo al partirse la línea', async () => {
  await renderWithTheme(<SnackbarHost />);
  await act(async () => showSnackbar('Reembolso de prueba aprobado: $ 190.000 (100 %).'));

  expect(rawText(screen.getByText(/Reembolso de prueba aprobado/))).toBe(
    'Reembolso de prueba aprobado: $\u00A0190.000 (100\u00A0%).',
  );
});

test('dura 3,8 s por defecto', async () => {
  expect(SNACKBAR_DURATION_MS).toBe(SnackbarDurations.long);
  await renderWithTheme(<SnackbarHost />);
  await act(async () => showSnackbar('Hola'));

  await act(async () => {
    jest.advanceTimersByTime(SNACKBAR_DURATION_MS - 1);
  });
  expect(screen.getByText('Hola')).toBeOnTheScreen();

  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  expect(screen.queryByText('Hola')).toBeNull();
});

test('el corto dura 3,2 s', async () => {
  await renderWithTheme(<SnackbarHost />);
  await act(async () => showSnackbar('Perfil actualizado.', SnackbarDurations.short));

  await act(async () => {
    jest.advanceTimersByTime(SnackbarDurations.short - 1);
  });
  expect(screen.getByText('Perfil actualizado.')).toBeOnTheScreen();

  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  expect(screen.queryByText('Perfil actualizado.')).toBeNull();
});

test('uno nuevo reemplaza al anterior y reinicia el tiempo', async () => {
  await renderWithTheme(<SnackbarHost />);
  await act(async () => showSnackbar('Primero'));
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  await act(async () => showSnackbar('Segundo'));
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });

  expect(screen.queryByText('Primero')).toBeNull();
  expect(screen.getByText('Segundo')).toBeOnTheScreen();
});

test('un aviso mostrado antes de montar la pantalla se ve al montarla (sobrevive a la navegación)', async () => {
  showSnackbar('¡Gracias!');
  await renderWithTheme(<SnackbarHost />);
  expect(screen.getByText('¡Gracias!')).toBeOnTheScreen();
});

const layerBottom = () =>
  (StyleSheet.flatten(screen.getByTestId('snackbar-layer').props.style) as { bottom: number }).bottom;

test('pinta el aviso Niebla a 20 del borde más la zona segura de abajo', async () => {
  showSnackbar('Hola');
  await renderWithTheme(
    <SafeAreaInsetsContext.Provider value={{ top: 0, left: 0, right: 0, bottom: 34 }}>
      <SnackbarHost />
    </SafeAreaInsetsContext.Provider>,
  );
  expect((StyleSheet.flatten(screen.getByRole('alert').props.style) as { backgroundColor: string }).backgroundColor).toBe(
    lightPalette.inverse,
  );
  expect(layerBottom()).toBe(20 + 34);
});

test('en las pestañas va donde se le diga: sobre la barra flotante, a su holgura (112 en `FinalPerfil`)', async () => {
  showSnackbar('Hola');
  await renderWithTheme(
    <SafeAreaInsetsContext.Provider value={{ top: 0, left: 0, right: 0, bottom: 34 }}>
      <SnackbarHost bottomOffset={112} />
    </SafeAreaInsetsContext.Provider>,
  );
  expect(layerBottom()).toBe(112);
});
