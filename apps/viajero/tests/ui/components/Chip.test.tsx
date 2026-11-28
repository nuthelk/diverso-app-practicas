import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { processColor, StyleSheet } from 'react-native';

import { Chip } from '@/ui/components';
import { darkPalette, lightPalette } from '@/ui/theme';

import { advanceTime, animatedTransform, getAnimatedStyle } from '../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../support/reduce-motion';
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

  /** `transition: background-color 220ms var(--e), color 220ms, border-color 220ms, transform 120ms`. */
  describe('movimiento', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    function Toggle() {
      const [selected, setSelected] = useState(false);
      return <Chip label="Aventura" selected={selected} onPress={() => setSelected(true)} />;
    }

    const colorsOf = (chip: Parameters<typeof getAnimatedStyle>[0]) => {
      const box = getAnimatedStyle(chip);
      const text = getAnimatedStyle(screen.getByText('Aventura')) as { color?: string };
      return {
        background: processColor(box.backgroundColor as string),
        border: processColor(box.borderColor as string),
        text: processColor(text.color as string),
      };
    };

    it('al elegirlo, fondo, borde y texto se funden a los del elegido en 220 ms', async () => {
      await renderWithTheme(<Toggle />);
      const chip = screen.getByRole('button', { name: 'Aventura' });

      await fireEvent.press(chip);
      expect(chip).toBeSelected();
      await advanceTime(90);
      const midway = colorsOf(chip);
      expect(midway.background).not.toBe(processColor(lightPalette.surface));
      expect(midway.background).not.toBe(processColor(lightPalette.ink));

      await advanceTime(160);
      expect(colorsOf(chip)).toEqual({
        background: processColor(lightPalette.ink),
        border: processColor(lightPalette.ink),
        text: processColor(lightPalette.surface),
      });
    });

    it('con reduce motion el color cambia de una', async () => {
      enableReduceMotion();
      await renderWithTheme(<Toggle />);
      await settleReduceMotion();
      const chip = screen.getByRole('button', { name: 'Aventura' });

      await fireEvent.press(chip);
      await advanceTime(16);
      expect(colorsOf(chip).background).toBe(processColor(lightPalette.ink));
    });

    it('presionado se achica a .96 en 120 ms', async () => {
      await renderWithTheme(<Chip label="Relax" onPress={() => {}} />);
      const chip = screen.getByRole('button', { name: 'Relax' });
      await fireEvent(chip, 'pressIn');
      await advanceTime(130);
      expect(animatedTransform(chip, 'scale')).toBeCloseTo(0.96, 5);
    });
  });
});
