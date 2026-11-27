import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { IconButton } from '@/ui/components';
import { contrastRatio, darkPalette, lightPalette } from '@/ui/theme';

import { icon, renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

/** Botón de ícono redondo: «Volver» tonal 44 de las pantallas y glass 48 sobre foto. */
describe('IconButton', () => {
  it('tonal: círculo de 44, fondo `tonal`, ícono 20 en `ink`, con su etiqueta accesible', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<IconButton icon="arrow-left" accessibilityLabel="Volver" onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Volver' });
    const s = styleOf(button);
    expect(s.width).toBe(44);
    expect(s.height).toBe(44);
    expect(s.borderRadius).toBe(22);
    expect(s.backgroundColor).toBe(lightPalette.tonal);
    expect(icon('arrow-left')).toMatchObject({ size: 20, color: lightPalette.ink });

    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('glass: círculo de 48 con el vidrio sobre foto, claro y oscuro', async () => {
    await renderWithTheme(<IconButton variant="glass" icon="arrow-left" accessibilityLabel="Volver" onPress={() => {}} />);
    const light = styleOf(screen.getByRole('button', { name: 'Volver' }));
    expect(light).toMatchObject({ width: 48, height: 48, borderRadius: 24, backgroundColor: lightPalette.glassButton });

    await renderWithTheme(
      <IconButton variant="glass" icon="compare" accessibilityLabel="Agregar a comparar" onPress={() => {}} />,
      { mode: 'dark' },
    );
    expect(styleOf(screen.getByRole('button', { name: 'Agregar a comparar' })).backgroundColor).toBe(
      darkPalette.glassButton,
    );
    expect(icon('compare').color).toBe(darkPalette.ink);
  });

  it('plano (acción de un campo): 44 transparente con el ícono en `muted`', async () => {
    await renderWithTheme(<IconButton variant="plain" icon="eye" accessibilityLabel="Mostrar contraseña" onPress={() => {}} />);
    const s = styleOf(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(s).toMatchObject({ width: 44, height: 44, backgroundColor: 'transparent' });
    expect(icon('eye').color).toBe(lightPalette.muted);
  });

  it('un tamaño propio (el botón Filtros de 52) agranda el círculo', async () => {
    await renderWithTheme(<IconButton size={52} icon="sliders" accessibilityLabel="Filtros" onPress={() => {}} />);
    expect(styleOf(screen.getByRole('button', { name: 'Filtros' }))).toMatchObject({
      width: 52,
      height: 52,
      borderRadius: 26,
    });
  });

  it.each([
    ['claro', lightPalette],
    ['oscuro', darkPalette],
  ] as const)('el ícono tonal se distingue de su fondo (≥ 3:1) en %s', (_name, p) => {
    expect(contrastRatio(p.ink, p.tonal)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(p.muted, p.background)).toBeGreaterThanOrEqual(3);
  });

  it('deshabilitado: estado accesible, no avisa y se atenúa', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<IconButton icon="x" accessibilityLabel="Cerrar" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Cerrar' });
    expect(button).toBeDisabled();
    expect(styleOf(button).opacity).toBe(0.5);
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
