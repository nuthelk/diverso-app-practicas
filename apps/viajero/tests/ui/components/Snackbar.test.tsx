import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Snackbar } from '@/ui/components';
import { contrastRatio, darkPalette, lightPalette } from '@/ui/theme';

import { renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

/** Aviso flotante de `FinalPerfil` y `FinalReservaDetalle`: `inverse`, radio 16, 16 a los lados. */
describe('Snackbar', () => {
  it('se anuncia como alerta; fondo `inverse`, radio 16, relleno 14/16 y texto 14/600/20', async () => {
    await renderWithTheme(<Snackbar message="Perfil actualizado." />);
    const bubble = screen.getByRole('alert');
    expect(styleOf(bubble)).toMatchObject({
      backgroundColor: lightPalette.inverse,
      borderRadius: 16,
      paddingVertical: 14,
      paddingHorizontal: 16,
    });
    expect(bubble.props.accessibilityLiveRegion).toBe('polite');
    expect(styleOf(screen.getByText('Perfil actualizado.'))).toMatchObject({
      fontSize: 14,
      lineHeight: 20,
      fontFamily: 'Manrope_600SemiBold',
      color: lightPalette.onInverse,
    });
  });

  it('flota a 16 de los bordes y a la distancia pedida del fondo (20 por defecto)', async () => {
    await renderWithTheme(<Snackbar message="Hola" />);
    expect(styleOf(screen.getByTestId('snackbar-layer'))).toMatchObject({
      position: 'absolute',
      left: 0,
      right: 0,
      paddingHorizontal: 16,
      bottom: 20,
    });

    await renderWithTheme(<Snackbar message="Hola" bottomOffset={118} />);
    expect(styleOf(screen.getByTestId('snackbar-layer')).bottom).toBe(118);
  });

  it('en oscuro se invierte con la paleta oscura y se sigue leyendo (≥ 4,5:1)', async () => {
    await renderWithTheme(<Snackbar message="Hola" />, { mode: 'dark' });
    expect(styleOf(screen.getByRole('alert')).backgroundColor).toBe(darkPalette.inverse);
    expect(styleOf(screen.getByText('Hola')).color).toBe(darkPalette.onInverse);
    expect(contrastRatio(darkPalette.onInverse, darkPalette.inverse)).toBeGreaterThanOrEqual(4.5);
  });
});
