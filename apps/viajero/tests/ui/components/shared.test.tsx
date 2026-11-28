import { screen } from '@testing-library/react-native';
import { Animated, StyleSheet } from 'react-native';

import { DiversoLogo, Skeleton } from '@/ui/components';
import { Curves, lightPalette } from '@/ui/theme';

import { renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe('Skeleton', () => {
  afterEach(() => jest.restoreAllMocks());

  it('caja `tonal` 16 de alto y radio 10 por defecto, arranca en .45', async () => {
    await renderWithTheme(<Skeleton />);
    const s = styleOf(screen.getByTestId('skeleton'));
    expect(s.backgroundColor).toBe(lightPalette.tonal);
    expect(s.height).toBe(16);
    expect(s.borderRadius).toBe(10);
    expect(s.opacity).toBeCloseTo(0.45, 5);
  });

  it('pulso: .45 → 1 → .45 en tramos de 1100 ms easeInOut, en bucle', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    const loop = jest.spyOn(Animated, 'loop');
    await renderWithTheme(<Skeleton />);
    const steps = timing.mock.calls.map(([, config]) => config);
    expect(steps).toEqual([
      expect.objectContaining({ toValue: 1, duration: 1100, easing: Curves.easeInOut.fn }),
      expect.objectContaining({ toValue: 0.45, duration: 1100, easing: Curves.easeInOut.fn }),
    ]);
    expect(loop).toHaveBeenCalledTimes(1);
  });

  it('medidas propias', async () => {
    await renderWithTheme(<Skeleton width={120} height={22} radius={6} />);
    const s = styleOf(screen.getByTestId('skeleton'));
    expect([s.width, s.height, s.borderRadius]).toEqual([120, 22, 6]);
  });
});

describe('DiversoLogo', () => {
  it('máscara del colibrí teñida, 48 por defecto, sin semántica', async () => {
    await renderWithTheme(<DiversoLogo />);
    const logo = screen.getByTestId('diverso-logo', { includeHiddenElements: true });
    const s = styleOf(logo);
    expect(s.width).toBe(48);
    expect(s.height).toBe(48);
    expect(s.tintColor).toBe('#FFFFFF');
    expect(logo.props.accessible).toBe(false);
  });

  it('color y tamaño del llamador', async () => {
    await renderWithTheme(<DiversoLogo color="#1F6A4F" size={64} />);
    const s = styleOf(screen.getByTestId('diverso-logo', { includeHiddenElements: true }));
    expect([s.width, s.tintColor]).toEqual([64, '#1F6A4F']);
  });
});
