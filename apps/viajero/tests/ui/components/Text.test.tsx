import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { DefaultTextStyle, Text } from '@/ui/components';

import { renderWithTheme } from '../support/render-with-theme';

const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style);

/** Gotcha 1: sin un Text base propio el diseño se ve distinto (RN no hereda 1.43 ni 0.25). */
describe('Text base', () => {
  it('claro: ink #10261D, 14, lineHeight 14×1.43, letterSpacing 0.25', async () => {
    await renderWithTheme(<Text testID="t">hola</Text>);
    const s = styleOf('t');
    expect(s.color).toBe('#10261D');
    expect(s.fontSize).toBe(14);
    expect(s.lineHeight).toBeCloseTo(20.02, 5);
    expect(s.letterSpacing).toBe(0.25);
  });

  it('oscuro: ink #E7EFEA', async () => {
    await renderWithTheme(<Text testID="t">hola</Text>, { mode: 'dark' });
    expect(styleOf('t').color).toBe('#E7EFEA');
  });

  it('un estilo propio hereda altura y letter-spacing', async () => {
    await renderWithTheme(
      <Text testID="t" style={{ fontSize: 13, fontWeight: '700' }}>
        hola
      </Text>,
    );
    const s = styleOf('t');
    expect(s.fontSize).toBe(13);
    expect(s.lineHeight).toBeCloseTo(18.59, 5);
    expect(s.letterSpacing).toBe(0.25);
    expect(s.fontFamily).toBe('Manrope_700Bold');
  });

  it('variante de la escala M3', async () => {
    await renderWithTheme(
      <Text testID="t" variant="labelSmall">
        hola
      </Text>,
    );
    const s = styleOf('t');
    expect(s.fontSize).toBe(11);
    expect(s.fontFamily).toBe('Manrope_500Medium');
    expect(s.lineHeight).toBeCloseTo(15.95, 5);
    expect(s.letterSpacing).toBe(0.5);
  });

  it('un Text anidado hereda del padre, como un TextSpan', async () => {
    await renderWithTheme(
      <Text style={{ fontSize: 20, color: '#FF0000' }}>
        padre <Text testID="child">hijo</Text>
      </Text>,
    );
    const s = styleOf('child');
    expect(s.fontSize).toBe(20);
    expect(s.color).toBe('#FF0000');
  });

  it('DefaultTextStyle reemplaza la base (lo que hacen los botones de Flutter)', async () => {
    await renderWithTheme(
      <DefaultTextStyle style={{ fontSize: 15, fontWeight: '700', letterSpacing: -0.2, color: '#FFFFFF', height: null }}>
        <Text testID="t">Pagar</Text>
      </DefaultTextStyle>,
    );
    const s = styleOf('t');
    expect(s.fontSize).toBe(15);
    expect(s.letterSpacing).toBe(-0.2);
    expect(s.color).toBe('#FFFFFF');
    expect(s.lineHeight).toBeUndefined();
  });
});
