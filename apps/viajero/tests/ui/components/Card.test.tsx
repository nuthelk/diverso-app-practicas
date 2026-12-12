import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Card, Text } from '@/ui/components';
import { darkPalette, darkShadows, lightPalette, lightShadows } from '@/ui/theme';

import { renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

/** Tarjetas Niebla (S2): superficie con borde de 1 px; la sombra es solo de las que flotan. */
describe('Card', () => {
  it('por defecto: superficie, radio 28 y borde 1 `border`, sin sombra', async () => {
    await renderWithTheme(
      <Card testID="card">
        <Text>Personas</Text>
      </Card>,
    );
    const s = styleOf(screen.getByTestId('card'));
    expect(s.backgroundColor).toBe(lightPalette.surface);
    expect(s.borderRadius).toBe(28);
    expect(s.borderWidth).toBe(1);
    expect(s.borderColor).toBe(lightPalette.border);
    expect(s.boxShadow).toBeUndefined();
    expect(screen.getByText('Personas')).toBeOnTheScreen();
  });

  it.each([
    ['list', 26],
    ['inner', 22],
  ] as const)('variante %s: radio %d', async (variant, radius) => {
    await renderWithTheme(<Card testID="card" variant={variant} />);
    expect(styleOf(screen.getByTestId('card')).borderRadius).toBe(radius);
  });

  it('flotante en claro: la sombra `floating` con su borde de 1 (blanco sobre blanco no se recorta solo)', async () => {
    await renderWithTheme(<Card testID="card" floating />);
    const s = styleOf(screen.getByTestId('card'));
    expect(s.boxShadow).toBe(lightShadows.floating.boxShadow);
    expect(s.borderWidth).toBe(1);
    expect(s.borderColor).toBe(lightPalette.border);
  });

  it('en oscuro: superficie y borde de la paleta oscura; flotante = sombra negra + borde', async () => {
    await renderWithTheme(<Card testID="plain" />, { mode: 'dark' });
    const plain = styleOf(screen.getByTestId('plain'));
    expect(plain.backgroundColor).toBe(darkPalette.surface);
    expect(plain.borderColor).toBe(darkPalette.border);

    await renderWithTheme(<Card testID="floating" floating />, { mode: 'dark' });
    const floating = styleOf(screen.getByTestId('floating'));
    expect(floating.boxShadow).toBe(darkShadows.floating.boxShadow);
    expect(floating.borderWidth).toBe(1);
    expect(floating.borderColor).toBe(darkPalette.border);
  });
});
