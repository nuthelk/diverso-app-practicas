import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { EMOJI_EXPERIENCE_CATEGORY, ExperienceCategory, Plan, PlanStatus } from '@/core';
import { PlanPhoto, PlanRating, RatingBadge, RntBadge, SpotsBadge } from '@/ui/components/plan';
import { contrastRatio, darkPalette, lightPalette } from '@/ui/theme';

import { icon, renderWithTheme } from '../../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

function plan(overrides: Partial<ConstructorParameters<typeof Plan>[0]> = {}) {
  return new Plan({
    id: 'p1',
    agencyId: 'a1',
    title: 'Cascadas de San Rafael',
    destination: 'San Rafael',
    category: ExperienceCategory.nature,
    priceCop: 159000,
    status: PlanStatus.published,
    averageRating: 5,
    reviewsCount: 5,
    ...overrides,
  });
}

const palettes = [
  ['claro', 'light', lightPalette],
  ['oscuro', 'dark', darkPalette],
] as const;

describe('PlanPhoto', () => {
  it('pinta la foto real del plan recortada para llenar el marco', async () => {
    await renderWithTheme(<PlanPhoto uri="https://fotos.test/cascada.jpg" category={ExperienceCategory.nature} />);
    const image = screen.getByTestId('plan-photo-image');
    // expo-image normaliza la fuente a una lista antes de llegar a la vista nativa.
    expect(image.props.source).toEqual([{ uri: 'https://fotos.test/cascada.jpg' }]);
    expect(image.props.contentFit).toBe('cover');
    expect(screen.queryByTestId('plan-photo-fallback')).toBeNull();
  });

  it.each(palettes)('sin foto (%s): el emoji de la categoría sobre menta', async (_n, mode, p) => {
    await renderWithTheme(<PlanPhoto uri={null} category={ExperienceCategory.culture} />, { mode });
    const fallback = screen.getByTestId('plan-photo-fallback');
    expect(styleOf(fallback).backgroundColor).toBe(p.mint);
    expect(screen.getByText(EMOJI_EXPERIENCE_CATEGORY.cultura, { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('plan-photo-image')).toBeNull();
  });

  it('si la foto no carga, queda el emoji', async () => {
    await renderWithTheme(<PlanPhoto uri="https://fotos.test/rota.jpg" category={ExperienceCategory.adventure} />);
    await fireEvent(screen.getByTestId('plan-photo-image'), 'error', { nativeEvent: { error: 'HTTP 404' } });
    expect(screen.getByTestId('plan-photo-fallback')).toBeTruthy();
    expect(screen.queryByTestId('plan-photo-image')).toBeNull();
  });

  it('una foto nueva vuelve a intentarlo aunque la anterior haya fallado', async () => {
    const { rerender } = await renderWithTheme(<PlanPhoto uri="https://fotos.test/rota.jpg" category={ExperienceCategory.adventure} />);
    await fireEvent(screen.getByTestId('plan-photo-image'), 'error', { nativeEvent: { error: 'HTTP 404' } });
    await rerender(<PlanPhoto uri="https://fotos.test/otra.jpg" category={ExperienceCategory.adventure} />);
    expect(screen.getByTestId('plan-photo-image').props.source).toEqual([{ uri: 'https://fotos.test/otra.jpg' }]);
  });
});

describe('PlanRating', () => {
  it.each(palettes)('con reseñas (%s): estrella de la marca y «5.0 (5)» en 13/700 `ink`', async (_n, mode, p) => {
    await renderWithTheme(<PlanRating plan={plan()} />, { mode });
    expect(styleOf(screen.getByText('5.0 (5)'))).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_700Bold', color: p.ink });
    expect(icon('star')).toMatchObject({ size: 13, color: p.brand });
  });

  it('en el carril la estrella es de 14 y en la lista el texto va en 800 (como cada mockup)', async () => {
    const { rerender } = await renderWithTheme(<PlanRating plan={plan()} variant="rail" />);
    expect(icon('star').size).toBe(14);
    await rerender(<PlanRating plan={plan()} variant="list" />);
    expect(styleOf(screen.getByText('5.0 (5)')).fontFamily).toBe('Manrope_800ExtraBold');
  });

  it.each(palettes)('sin reseñas (%s): «Nueva» en una píldora menta, nunca un 0.0', async (_n, mode, p) => {
    await renderWithTheme(<PlanRating plan={plan({ reviewsCount: 0, averageRating: 0 })} />, { mode });
    expect(screen.queryByText(/0\.0/)).toBeNull();
    expect(styleOf(screen.getByText('Nueva')).color).toBe(p.onMint);
    expect(styleOf(screen.getByTestId('new-plan-badge')).backgroundColor).toBe(p.mint);
  });
});

describe('insignias sobre la foto', () => {
  it.each(palettes)('cupos (%s): píldora 28 `surface` con texto 12/800 `onMint`', async (_n, mode, p) => {
    await renderWithTheme(<SpotsBadge label="22 cupos" />, { mode });
    const badge = screen.getByTestId('spots-badge');
    expect(styleOf(badge)).toMatchObject({ height: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: p.surface });
    expect(styleOf(screen.getByText('22 cupos'))).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_800ExtraBold', color: p.onMint });
    expect(contrastRatio(p.onMint, p.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(palettes)('«Verificada RNT» (%s): fondo `photoBadge`, escudo con check y texto blanco 12/700', async (_n, mode, p) => {
    await renderWithTheme(<RntBadge />, { mode });
    expect(styleOf(screen.getByTestId('rnt-badge'))).toMatchObject({ height: 28, borderRadius: 14, backgroundColor: p.photoBadge });
    expect(styleOf(screen.getByText('Verificada RNT'))).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_700Bold', color: '#FFFFFF' });
    expect(icon('shield-check')).toMatchObject({ size: 14, color: '#FFFFFF' });
  });

  it.each(palettes)('puntaje (%s): píldora `surface`, estrella de la marca y «5.0 (5)» 12/800 `ink`', async (_n, mode, p) => {
    await renderWithTheme(<RatingBadge plan={plan()} />, { mode });
    expect(styleOf(screen.getByTestId('rating-badge'))).toMatchObject({ height: 28, borderRadius: 14, backgroundColor: p.surface });
    expect(styleOf(screen.getByText('5.0 (5)'))).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_800ExtraBold', color: p.ink });
    expect(icon('star')).toMatchObject({ size: 13, color: p.brand });
  });

  it('puntaje sin reseñas: «Nueva»', async () => {
    await renderWithTheme(<RatingBadge plan={plan({ reviewsCount: 0 })} />);
    expect(screen.getByText('Nueva')).toBeTruthy();
    expect(screen.queryByTestId('icon-star', { includeHiddenElements: true })).toBeNull();
  });
});
