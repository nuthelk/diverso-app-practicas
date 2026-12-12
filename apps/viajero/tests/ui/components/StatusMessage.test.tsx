import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Button, StatusMessage } from '@/ui/components';
import { darkPalette, lightPalette } from '@/ui/theme';

import { renderWithTheme } from '../support/render-with-theme';

/** Estado vacío o de error Niebla («Sin resultados» de `FinalPlanesAgencia`). */

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe('StatusMessage', () => {
  test('título como encabezado, mensaje, detalle técnico y acción', async () => {
    const retry = jest.fn();
    await renderWithTheme(
      <StatusMessage
        icon="wifi-off"
        title="Sin conexión"
        message="No pudimos cargar los planes."
        details="Error: sin red"
        action={<Button label="Reintentar" onPress={retry} />}
      />,
    );

    expect(screen.getByRole('header', { name: 'Sin conexión' })).toBeOnTheScreen();
    expect(screen.getByText('No pudimos cargar los planes.')).toBeOnTheScreen();
    expect(screen.getByTestId('status-message-details')).toHaveTextContent('Error: sin red');
    // Sin opacidad: `muted` ya es el gris más claro que pasa 4,5:1.
    expect(StyleSheet.flatten(screen.getByTestId('status-message-details').props.style).opacity ?? 1).toBe(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  test('sin detalle ni acción no los pinta', async () => {
    await renderWithTheme(<StatusMessage icon="search" title="Sin resultados" message="Prueba con otro destino." />);

    expect(screen.queryByTestId('status-message-details')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  for (const [mode, p] of [
    ['light', lightPalette],
    ['dark', darkPalette],
  ] as const) {
    test(`${mode}: título 17/800 en ink y mensaje en muted`, async () => {
      await renderWithTheme(<StatusMessage icon="search" title="Sin resultados" message="Prueba con otro destino." />, { mode });

      expect(styleOf(screen.getByText('Sin resultados'))).toMatchObject({ fontSize: 17, fontFamily: 'Manrope_800ExtraBold', color: p.ink });
      expect(styleOf(screen.getByText('Prueba con otro destino.')).color).toBe(p.muted);
    });
  }
});
