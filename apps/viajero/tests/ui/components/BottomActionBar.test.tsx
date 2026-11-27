import { screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { BottomActionBar, Button } from '@/ui/components';
import { darkPalette, darkShadows, lightPalette, lightShadows } from '@/ui/theme';

import { renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

const withBottomInset = (bottom: number, ui: ReactElement) => (
  <SafeAreaInsetsContext.Provider value={{ top: 0, left: 0, right: 0, bottom }}>{ui}</SafeAreaInsetsContext.Provider>
);

/** Barra inferior de `FinalCheckout`, `FinalDatos`, `FinalReservaDetalle` y `FinalConfirmacion`. */
describe('BottomActionBar', () => {
  it('blanca con borde superior, esquinas de 24 arriba y relleno 14/16/26', async () => {
    await renderWithTheme(
      <BottomActionBar testID="bar">
        <Button label="Guardar y continuar" onPress={() => {}} />
      </BottomActionBar>,
    );
    expect(styleOf(screen.getByTestId('bar'))).toMatchObject({
      backgroundColor: lightPalette.surface,
      borderTopWidth: 1,
      borderTopColor: lightPalette.border,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingTop: 14,
      paddingHorizontal: 16,
      paddingBottom: 26,
    });
    expect(styleOf(screen.getByTestId('bar')).boxShadow).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Guardar y continuar' })).toBeOnTheScreen();
  });

  it('con la barra de gestos o el indicador de inicio, el inset reemplaza el aire de abajo', async () => {
    await renderWithTheme(withBottomInset(34, <BottomActionBar testID="bar" />));
    expect(styleOf(screen.getByTestId('bar')).paddingBottom).toBe(14 + 34);
  });

  it('un inset chico no achica el aire del mockup', async () => {
    await renderWithTheme(withBottomInset(8, <BottomActionBar testID="bar" />));
    expect(styleOf(screen.getByTestId('bar')).paddingBottom).toBe(26);
  });

  it('con el teclado abierto sube por encima de él (el mayor entre el teclado y el inset)', async () => {
    await renderWithTheme(withBottomInset(34, <BottomActionBar testID="bar" keyboardHeight={300} />));
    expect(styleOf(screen.getByTestId('bar')).paddingBottom).toBe(14 + 300);
  });

  it('elevada (sobre contenido que pasa por debajo, como en Filtros): sombra `barUp`', async () => {
    await renderWithTheme(<BottomActionBar testID="bar" elevated />);
    expect(styleOf(screen.getByTestId('bar')).boxShadow).toBe(lightShadows.barUp.boxShadow);
  });

  it('en oscuro, superficie y borde de la paleta oscura', async () => {
    await renderWithTheme(<BottomActionBar testID="bar" elevated />, { mode: 'dark' });
    const s = styleOf(screen.getByTestId('bar'));
    expect(s.backgroundColor).toBe(darkPalette.surface);
    expect(s.borderTopColor).toBe(darkPalette.border);
    expect(s.boxShadow).toBe(darkShadows.barUp.boxShadow);
  });
});
