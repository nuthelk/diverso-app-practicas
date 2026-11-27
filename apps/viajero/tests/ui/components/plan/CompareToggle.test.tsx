import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { CompareToggle } from '@/ui/components/plan';
import { darkPalette, lightPalette } from '@/ui/theme';

import { icon, renderWithTheme } from '../../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

/**
 * Botón de comparar sobre la foto de la tarjeta ancha (`FinalExplorar`: 40, `glassButton`, flechas
 * de 18, «Agregar a comparar»). El mockup no dibuja el estado elegido: va en la marca con un check,
 * como la tarjeta vieja.
 */
describe('CompareToggle', () => {
  it.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('sin elegir (%s): 40 de vidrio con las flechas `ink` y «Agregar a comparar»', async (_n, mode, p) => {
    const onPress = jest.fn();
    await renderWithTheme(<CompareToggle selected={false} onPress={onPress} />, { mode });
    const button = screen.getByRole('button', { name: 'Agregar a comparar' });
    expect(button).not.toBeSelected();
    expect(styleOf(button)).toMatchObject({ width: 40, height: 40, borderRadius: 20, backgroundColor: p.glassButton });
    expect(icon('compare')).toMatchObject({ size: 18, color: p.ink });

    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('elegido (%s): fondo de la marca con un check y «Quitar de comparar»', async (_n, mode, p) => {
    await renderWithTheme(<CompareToggle selected onPress={() => {}} />, { mode });
    const button = screen.getByRole('button', { name: 'Quitar de comparar' });
    expect(button).toBeSelected();
    expect(styleOf(button).backgroundColor).toBe(p.brand);
    expect(icon('check')).toMatchObject({ size: 18, color: p.onBrand });
  });

  it('el área táctil llega a 44 sin agrandar el dibujo', async () => {
    await renderWithTheme(<CompareToggle selected={false} onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Agregar a comparar' }).props.hitSlop).toBe(2);
  });

  it('sobre la foto de la ficha: 48 con flechas de 20 (`FinalPlan`), sin agrandar el área táctil', async () => {
    await renderWithTheme(<CompareToggle selected={false} size={48} onPress={() => {}} />);
    const button = screen.getByRole('button', { name: 'Agregar a comparar' });
    expect(styleOf(button)).toMatchObject({ width: 48, height: 48, borderRadius: 24 });
    expect(icon('compare').size).toBe(20);
    expect(button.props.hitSlop).toBeUndefined();
  });
});
