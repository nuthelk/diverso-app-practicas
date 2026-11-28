import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { processColor, StyleSheet } from 'react-native';

import { SegmentedControl, type SegmentOption } from '@/ui/components/motion';
import { darkPalette, darkShadows, lightPalette, lightShadows } from '@/ui/theme';

import { advanceTime, animatedTransform, getAnimatedStyle } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderWithTheme } from '../../support/render-with-theme';

/**
 * Segmentados de `FinalReservas` (pestañas «Próximas / Historial») y `FinalAgencias` (orden, radios):
 * pista `tonal` de 48 con thumb blanco de 40 que se desliza con `left 420ms cubic-bezier(.3,1.25,.5,1)`
 * y texto 14/700 `muted` → 14/800 `ink` (`color 200ms`).
 */
type Tab = 'upcoming' | 'history';
const TABS: readonly SegmentOption<Tab>[] = [
  { value: 'upcoming', label: 'Próximas (2)' },
  { value: 'history', label: 'Historial (16)' },
];
type Sort = 'rating' | 'plans' | 'name';
const SORTS: readonly SegmentOption<Sort>[] = [
  { value: 'rating', label: 'Puntaje' },
  { value: 'plans', label: 'Más planes' },
  { value: 'name', label: 'Nombre' },
];

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

/** El ancho del mockup (390 − 2 × 16). */
function layoutTrack(width = 358) {
  return fireEvent(screen.getByTestId('segmented'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height: 48 } },
  });
}

function Tabs({ onChange }: { onChange?: (value: Tab) => void }) {
  const [value, setValue] = useState<Tab>('upcoming');
  return (
    <SegmentedControl
      testID="segmented"
      options={TABS}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('SegmentedControl', () => {
  it('pestañas: `tablist` con `tab`; la elegida tiene `selected` y tocar otra avisa y la elige', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<Tabs onChange={onChange} />);
    // Un contenedor no es «accesible» (agruparía a sus hijos en iOS): el rol va en la pista y cada
    // segmento se anuncia por separado.
    expect(screen.getByTestId('segmented')).toHaveProp('accessibilityRole', 'tablist');
    expect(screen.getByRole('tab', { name: 'Próximas (2)' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Historial (16)' })).not.toBeSelected();

    await fireEvent.press(screen.getByRole('tab', { name: 'Historial (16)' }));
    expect(onChange).toHaveBeenCalledWith('history');
    expect(screen.getByRole('tab', { name: 'Historial (16)' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Próximas (2)' })).not.toBeSelected();
  });

  it('tocar la que ya está elegida no avisa', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<Tabs onChange={onChange} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Próximas (2)' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('radios (orden de agencias): `radiogroup` con nombre y `radio` marcado', async () => {
    await renderWithTheme(
      <SegmentedControl
        testID="segmented"
        kind="radio"
        accessibilityLabel="Ordenar agencias"
        options={SORTS}
        value="plans"
        onChange={() => {}}
      />,
    );
    expect(screen.getByTestId('segmented').props).toMatchObject({
      accessibilityRole: 'radiogroup',
      accessibilityLabel: 'Ordenar agencias',
    });
    expect(screen.getByRole('radio', { name: 'Más planes' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Puntaje' })).not.toBeChecked();
  });

  it('pista `tonal` de 48 (radio 24) y segmentos de 40 con área táctil de 44', async () => {
    await renderWithTheme(<Tabs />);
    expect(styleOf(screen.getByTestId('segmented'))).toMatchObject({
      height: 48,
      borderRadius: 24,
      padding: 4,
      backgroundColor: lightPalette.tonal,
    });
    const tab = screen.getByRole('tab', { name: 'Historial (16)' });
    expect(styleOf(tab)).toMatchObject({ height: 40, borderRadius: 20 });
    expect(tab.props.hitSlop).toEqual({ top: 2, bottom: 2 });
  });

  it('el thumb mide un segmento y se ubica sin animar al medir la pista', async () => {
    await renderWithTheme(<Tabs />);
    await layoutTrack();
    const thumb = screen.getByTestId('segmented-thumb', { includeHiddenElements: true });
    expect(styleOf(thumb)).toMatchObject({ width: 175, height: 40, borderRadius: 20, top: 4, left: 4 });
    expect(animatedTransform(thumb, 'translateX')).toBe(0);
  });

  it('al elegir otra, el thumb se desliza en 420 ms y termina en la x del segmento', async () => {
    await renderWithTheme(<Tabs />);
    await layoutTrack();
    const thumb = screen.getByTestId('segmented-thumb', { includeHiddenElements: true });

    await fireEvent.press(screen.getByRole('tab', { name: 'Historial (16)' }));
    await advanceTime(100);
    const midway = animatedTransform(thumb, 'translateX')!;
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(175);

    await advanceTime(340);
    expect(animatedTransform(thumb, 'translateX')).toBeCloseTo(175, 3);
  });

  it('con tres segmentos (358 → 116,67) el tercero queda en 233,33', async () => {
    function Sorts() {
      const [value, setValue] = useState<Sort>('rating');
      return <SegmentedControl kind="radio" testID="segmented" options={SORTS} value={value} onChange={setValue} />;
    }
    await renderWithTheme(<Sorts />);
    await layoutTrack();
    await fireEvent.press(screen.getByRole('radio', { name: 'Nombre' }));
    await advanceTime(500);
    const thumb = screen.getByTestId('segmented-thumb', { includeHiddenElements: true });
    expect(styleOf(thumb).width).toBeCloseTo(116.67, 2);
    expect(animatedTransform(thumb, 'translateX')).toBeCloseTo(233.33, 2);
  });

  it('con reduce motion el thumb salta (sin deslizarse)', async () => {
    enableReduceMotion();
    await renderWithTheme(<Tabs />);
    await settleReduceMotion();
    await layoutTrack();

    await fireEvent.press(screen.getByRole('tab', { name: 'Historial (16)' }));
    await advanceTime(16);
    const thumb = screen.getByTestId('segmented-thumb', { includeHiddenElements: true });
    expect(animatedTransform(thumb, 'translateX')).toBeCloseTo(175, 3);
  });

  it('texto: la elegida 14/800 `ink`, las demás 14/700 `muted`; el color se funde en 200 ms', async () => {
    await renderWithTheme(<Tabs />);
    const colorOf = (label: string) => processColor((getAnimatedStyle(screen.getByText(label)) as { color?: string }).color);
    expect(styleOf(screen.getByText('Próximas (2)'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_800ExtraBold' });
    expect(styleOf(screen.getByText('Historial (16)'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_700Bold' });
    expect(colorOf('Próximas (2)')).toBe(processColor(lightPalette.ink));
    expect(colorOf('Historial (16)')).toBe(processColor(lightPalette.muted));

    await fireEvent.press(screen.getByRole('tab', { name: 'Historial (16)' }));
    await advanceTime(100);
    expect(colorOf('Historial (16)')).not.toBe(processColor(lightPalette.ink));
    await advanceTime(120);
    expect(colorOf('Historial (16)')).toBe(processColor(lightPalette.ink));
    expect(colorOf('Próximas (2)')).toBe(processColor(lightPalette.muted));
    expect(styleOf(screen.getByText('Historial (16)')).fontFamily).toBe('Manrope_800ExtraBold');
  });

  it.each([
    ['claro', 'light', lightPalette, lightShadows],
    ['oscuro', 'dark', darkPalette, darkShadows],
  ] as const)('colores (%s): pista `tonal`, thumb `surface` con la sombra `thumb`', async (_n, mode, palette, shadows) => {
    await renderWithTheme(<SegmentedControl testID="segmented" options={TABS} value="upcoming" onChange={() => {}} />, {
      mode,
    });
    expect(styleOf(screen.getByTestId('segmented')).backgroundColor).toBe(palette.tonal);
    const thumb = styleOf(screen.getByTestId('segmented-thumb', { includeHiddenElements: true }));
    expect(thumb).toMatchObject({ backgroundColor: palette.surface, ...shadows.thumb });
  });

  it('el thumb es decorativo: no lo encuentra un lector de pantalla', async () => {
    await renderWithTheme(<Tabs />);
    expect(screen.queryByTestId('segmented-thumb')).toBeNull();
  });
});
