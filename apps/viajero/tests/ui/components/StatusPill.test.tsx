import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { StatusPill, type StatusTone } from '@/ui/components';
import { contrastRatio, darkPalette, lightPalette, type Palette } from '@/ui/theme';

import { renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

/**
 * Píldoras de estado: la de la reserva (`FinalReservas`, 28) y la de cupos de «Elige la fecha»
 * (`FinalPlan`, 22). «Pendiente» no tiene mockup: va en el ámbar de aviso.
 */
const tones: [StatusTone, string, (p: Palette) => [string, string]][] = [
  ['confirmed', 'Confirmada', (p) => [p.mint, p.onMint]],
  ['pending', 'Pendiente', (p) => [p.warning, p.onWarning]],
  ['cancelled', 'Cancelada', (p) => [p.dangerContainer, p.onDangerContainer]],
  ['completed', 'Completada', (p) => [p.tonal, p.inkSecondary]],
  ['available', '22 cupos', (p) => [p.tonal, p.inkSecondary]],
  ['fewSpots', 'Últimos 8 cupos', (p) => [p.warning, p.onWarning]],
  ['soldOut', 'Agotado', (p) => [p.divider, p.muted]],
];

describe('StatusPill', () => {
  it('normal: 28 de alto, relleno 10, radio 14 y texto 12/800', async () => {
    await renderWithTheme(<StatusPill testID="pill" tone="confirmed" label="Confirmada" />);
    expect(styleOf(screen.getByTestId('pill'))).toMatchObject({ height: 28, paddingHorizontal: 10, borderRadius: 14 });
    expect(styleOf(screen.getByText('Confirmada'))).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_800ExtraBold' });
  });

  it('chica (cupos de la hoja de fechas): 22, relleno 8, radio 11', async () => {
    await renderWithTheme(<StatusPill testID="pill" size="small" tone="fewSpots" label="Últimos 8 cupos" />);
    expect(styleOf(screen.getByTestId('pill'))).toMatchObject({ height: 22, paddingHorizontal: 8, borderRadius: 11 });
  });

  describe.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('colores (%s)', (_name, mode, palette) => {
    it.each(tones)('%s «%s»', async (tone, label, colors) => {
      await renderWithTheme(<StatusPill testID="pill" tone={tone} label={label} />, { mode });
      const [background, content] = colors(palette);
      expect(styleOf(screen.getByTestId('pill')).backgroundColor).toBe(background);
      expect(styleOf(screen.getByText(label)).color).toBe(content);
      expect(contrastRatio(content, background)).toBeGreaterThanOrEqual(4.5);
    });
  });
});
