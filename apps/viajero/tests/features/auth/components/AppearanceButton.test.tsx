import { fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';

import { AppearanceButton } from '@/features/auth/components/AppearanceButton';
import { lightPalette, useThemeMode } from '@/ui/theme';

import { icons, renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * Botón «Apariencia» del login (`FinalLogin`): redondo `tonal` de 44 que cicla Sistema → Claro →
 * Oscuro sobre el modo global del tema y lo anuncia al lector de pantalla.
 */

function ModeProbe() {
  return <Text testID="mode">{useThemeMode().mode}</Text>;
}

async function renderButton() {
  await renderWithTheme(
    <>
      <AppearanceButton />
      <ModeProbe />
    </>,
    { mode: 'system' },
  );
}

const button = () => screen.getByRole('button', { name: /^Apariencia/ });
const mode = () => screen.getByTestId('mode').props.children;

let announce: jest.SpyInstance;
beforeEach(() => {
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  announce.mockClear();
});
afterEach(() => announce.mockRestore());

test('redondo tonal de 44 con el ícono en `inkSecondary`; su nombre dice el modo actual', async () => {
  await renderButton();
  const style = StyleSheet.flatten(button().props.style);
  expect([style.width, style.height, style.backgroundColor]).toEqual([44, 44, lightPalette.tonal]);
  expect(button().props.accessibilityLabel).toBe('Apariencia: Sistema');
  expect(icons('smartphone')[0]?.color).toBe(lightPalette.inkSecondary);
});

test('cicla Sistema → Claro → Oscuro → Sistema, con su ícono, y anuncia cada cambio', async () => {
  await renderButton();

  await fireEvent.press(button());
  expect(mode()).toBe('light');
  expect(button().props.accessibilityLabel).toBe('Apariencia: Claro');
  expect(icons('sun')).toHaveLength(1);

  await fireEvent.press(button());
  expect(mode()).toBe('dark');
  expect(icons('moon')).toHaveLength(1);

  await fireEvent.press(button());
  expect(mode()).toBe('system');
  expect(icons('smartphone')).toHaveLength(1);

  expect(announce.mock.calls).toEqual([['Apariencia: Claro'], ['Apariencia: Oscuro'], ['Apariencia: Sistema']]);
});
