import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { FiltersButton } from '@/features/catalog/components/FiltersButton';
import { darkPalette, lightPalette } from '@/ui/theme';

import { renderWithTheme } from '../../../ui/support/render-with-theme';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * Botón «Filtros» junto al buscador (`FinalExplorar`): círculo `tonal` de 52 con el ícono de
 * deslizadores; con filtros activos lleva una insignia con la cantidad (también para el lector de
 * pantalla) y abre la hoja.
 */

const vm = (activeFilterCount: number) =>
  ({ activeFilterCount, destination: null, maxPrice: null, date: null, destinations: [], applyFilters: jest.fn() }) as const;
const button = () => screen.getByRole('button', { name: 'Filtros' });
const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe('FiltersButton', () => {
  for (const [mode, p] of [
    ['light', lightPalette],
    ['dark', darkPalette],
  ] as const) {
    test(`${mode}: círculo tonal de 52 con el ícono en ink`, async () => {
      await renderWithTheme(<FiltersButton vm={vm(0)} />, { mode });

      expect(styleOf(button())).toMatchObject({ width: 52, height: 52, borderRadius: 26, backgroundColor: p.tonal });
      expect(styleOf(screen.getByTestId('icon-sliders', { includeHiddenElements: true })).color).toBe(p.ink);
    });
  }

  test('sin filtros activos no hay insignia', async () => {
    await renderWithTheme(<FiltersButton vm={vm(0)} />);

    expect(screen.queryByTestId('filters-badge', { includeHiddenElements: true })).toBeNull();
    expect(button().props.accessibilityValue?.text).toBeUndefined();
  });

  test('con filtros activos la insignia (de la marca) dice cuántos y el lector de pantalla también', async () => {
    await renderWithTheme(<FiltersButton vm={vm(2)} />);

    const badge = screen.getByTestId('filters-badge', { includeHiddenElements: true });
    expect(badge).toHaveTextContent('2');
    expect(styleOf(badge).backgroundColor).toBe(lightPalette.inverse);
    expect(button().props.accessibilityValue).toEqual({ text: '2 activos' });
  });

  test('un solo filtro: «1 activo»', async () => {
    await renderWithTheme(<FiltersButton vm={vm(1)} />);

    expect(button().props.accessibilityValue).toEqual({ text: '1 activo' });
  });

  test('tocarlo abre la hoja de filtros', async () => {
    await renderWithTheme(<FiltersButton vm={vm(0)} />);
    expect(screen.queryByTestId('filters-sheet')).toBeNull();

    await fireEvent.press(button());

    expect(screen.getByTestId('filters-sheet')).toBeOnTheScreen();
  });
});
