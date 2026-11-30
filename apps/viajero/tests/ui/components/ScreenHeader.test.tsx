import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ScreenHeader } from '@/ui/components';
import { darkPalette, lightPalette } from '@/ui/theme';

import { icon, renderWithTheme, testTopInset } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

/** Barra de `FinalCheckout`, `FinalComparar`, `FinalResena` y `FinalPlanesAgencia`. */
describe('ScreenHeader', () => {
  it('«Volver» tonal de 44 y el título 19/800 como encabezado, bajo la barra de estado', async () => {
    const onBack = jest.fn();
    await renderWithTheme(<ScreenHeader testID="header" title="Confirmar y pagar" onBack={onBack} />);

    const container = styleOf(screen.getByTestId('header'));
    expect(container.paddingTop).toBe(testTopInset);
    const row = styleOf(screen.getByTestId('header-row'));
    expect(row).toMatchObject({ minHeight: 52, paddingHorizontal: 16, gap: 12 });

    const title = screen.getByRole('header', { name: 'Confirmar y pagar' });
    expect(styleOf(title)).toMatchObject({
      fontSize: 19,
      lineHeight: 24,
      fontFamily: 'Manrope_800ExtraBold',
      color: lightPalette.ink,
    });
    expect(title.props.numberOfLines).toBe(1);

    const back = screen.getByRole('button', { name: 'Volver' });
    expect(styleOf(back)).toMatchObject({ width: 44, height: 44, backgroundColor: lightPalette.tonal });
    expect(icon('arrow-left').color).toBe(lightPalette.ink);
    await fireEvent.press(back);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('con subtítulo 13/600 `muted` en una línea (el nombre de la agencia)', async () => {
    await renderWithTheme(<ScreenHeader title="Planes publicados" subtitle="Guatapé Destinos SAS" onBack={() => {}} />);
    const subtitle = screen.getByText('Guatapé Destinos SAS');
    expect(styleOf(subtitle)).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
    expect(subtitle.props.numberOfLines).toBe(1);
  });

  it('una etiqueta propia para volver', async () => {
    await renderWithTheme(<ScreenHeader title="Tu reseña" onBack={() => {}} backLabel="Volver a la reserva" />);
    expect(screen.getByRole('button', { name: 'Volver a la reserva' })).toBeOnTheScreen();
  });

  it('en oscuro, los colores de la paleta oscura', async () => {
    await renderWithTheme(<ScreenHeader title="Comparar planes" subtitle="2 planes" onBack={() => {}} />, {
      mode: 'dark',
    });
    expect(styleOf(screen.getByRole('header', { name: 'Comparar planes' })).color).toBe(darkPalette.ink);
    expect(styleOf(screen.getByText('2 planes')).color).toBe(darkPalette.muted);
    expect(styleOf(screen.getByRole('button', { name: 'Volver' })).backgroundColor).toBe(darkPalette.tonal);
  });
});
