import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Chip } from '@/ui/components';
import { darkPalette, lightPalette } from '@/ui/theme';

import { renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

/** Chips de categoría de `FinalExplorar` (40) y de `FinalPlanesAgencia` (38). */
describe('Chip', () => {
  it('sin elegir: píldora de 40 `surface` con borde 1 `borderStrong` y texto 14/700 `ink`', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Chip label="Aventura" onPress={onPress} />);
    const chip = screen.getByRole('button', { name: 'Aventura' });
    expect(chip).not.toBeSelected();
    expect(styleOf(chip)).toMatchObject({
      height: 40,
      borderRadius: 20,
      paddingHorizontal: 16,
      borderWidth: 1,
      backgroundColor: lightPalette.surface,
      borderColor: lightPalette.borderStrong,
    });
    expect(styleOf(screen.getByText('Aventura'))).toMatchObject({
      fontSize: 14,
      fontFamily: 'Manrope_700Bold',
      color: lightPalette.ink,
    });

    await fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('elegido (%s): estado accesible, fondo y borde `ink` con texto `surface`', async (_n, mode, p) => {
    await renderWithTheme(<Chip label="Todos" selected onPress={() => {}} />, { mode });
    const chip = screen.getByRole('button', { name: 'Todos' });
    expect(chip).toBeSelected();
    expect(styleOf(chip)).toMatchObject({ backgroundColor: p.ink, borderColor: p.ink });
    expect(styleOf(screen.getByText('Todos')).color).toBe(p.surface);
  });

  it('chico: 38 con relleno 14, y su área táctil llega a 44', async () => {
    await renderWithTheme(<Chip size="small" label="Relax" onPress={() => {}} />);
    const chip = screen.getByRole('button', { name: 'Relax' });
    expect(styleOf(chip)).toMatchObject({ height: 38, borderRadius: 19, paddingHorizontal: 14 });
    expect(chip.props.hitSlop).toEqual({ top: 3, bottom: 3 });
  });
});
