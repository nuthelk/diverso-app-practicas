import { fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useTabBarClearance } from '@/features/shell/hooks/use-tab-bar-clearance';
import { AppShell } from '@/features/shell/views/AppShell';
import { lightPalette, ThemeProvider } from '@/ui/theme';

/**
 * Shell de pestañas con la barra flotante Niebla (S3, D-b): cuatro destinos (Explorar, Agencias,
 * Reservas, Perfil), la barra pasa por encima de las páginas (que ocupan toda la pantalla) y cada
 * página sabe cuánto dejar abajo con `useTabBarClearance`. Sin red ni Supabase: las páginas son
 * marcadores.
 */

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 400, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}
    >
      <ThemeProvider initialMode="light">{children}</ThemeProvider>
    </SafeAreaProvider>
  );
}

const page = (text: string) => () => <Text testID={`page ${text}`}>{text}</Text>;

/** Página que muestra la holgura que le toca (como harán las listas de cada pestaña). */
function ClearancePage() {
  return <Text testID="clearance">{String(useTabBarClearance())}</Text>;
}

async function renderShell({ explore = page('Página explorar') }: { explore?: () => ReactElement } = {}) {
  return renderRouter(
    {
      '(tabs)/_layout': AppShell,
      '(tabs)/index': explore,
      '(tabs)/agencias': page('Página agencias'),
      '(tabs)/reservas': page('Página reservas'),
      '(tabs)/perfil': page('Página perfil'),
    },
    { initialUrl: '/', wrapper: Wrapper },
  );
}

const bar = () => screen.getByTestId('tab-bar');
const tab = (label: string) => within(bar()).getByRole('tab', { name: label });

afterEach(() => jest.useRealTimers());

test('tiene cuatro destinos en el orden de la marca: Explorar, Agencias, Reservas, Perfil', async () => {
  await renderShell();
  expect(within(bar()).getAllByRole('tab').map((t) => t.props.accessibilityLabel)).toEqual([
    'Explorar',
    'Agencias',
    'Reservas',
    'Perfil',
  ]);
});

test('el destino activo cambia al tocar, muestra su página y solo él lleva etiqueta', async () => {
  const r = await renderShell();
  expect(tab('Explorar')).toBeSelected();
  expect(within(bar()).getByText('Explorar')).toBeOnTheScreen();
  expect(screen.getByText('Página explorar')).toBeOnTheScreen();

  await fireEvent.press(tab('Agencias'));
  expect(tab('Agencias')).toBeSelected();
  expect(screen.getByText('Página agencias')).toBeOnTheScreen();
  expect(r.getPathname()).toBe('/agencias');

  await fireEvent.press(tab('Perfil'));
  expect(tab('Perfil')).toBeSelected();
  expect(tab('Explorar')).not.toBeSelected();
  expect(within(bar()).getByText('Perfil')).toBeOnTheScreen();
  expect(within(bar()).queryByText('Explorar')).toBeNull();
  expect(screen.getByText('Página perfil')).toBeOnTheScreen();
  expect(r.getPathname()).toBe('/perfil');
});

test('tocar la pestaña activa no navega ni recrea su página', async () => {
  const r = await renderShell();
  await fireEvent.press(tab('Explorar'));
  expect(r.getPathname()).toBe('/');
  expect(screen.getByText('Página explorar')).toBeOnTheScreen();
});

test('flota sobre las páginas: absoluta, a 16 de los lados y de abajo, píldora de 64', async () => {
  await renderShell();
  expect(styleOf(bar())).toMatchObject({
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    height: 64,
    borderRadius: 32,
    backgroundColor: lightPalette.surface,
  });
});

test('las páginas reciben la holgura de la barra (112) desde el primer cuadro y siguen al alto medido', async () => {
  await renderShell({ explore: ClearancePage });
  // Antes de medir: el navegador toma el alto declarado en `tabBarStyle` (sin él serían 49 + inset).
  expect(screen.getByTestId('clearance')).toHaveTextContent('112');

  await fireEvent(bar(), 'layout', { nativeEvent: { layout: { x: 16, y: 720, width: 368, height: 70 } } });

  expect(screen.getByTestId('clearance')).toHaveTextContent(String(70 + 16 + 32));
});

test('cada destino lleva su ícono Feather del mockup (brújula, tienda, recibo, persona)', async () => {
  await renderShell();
  const count = (name: string) => within(bar()).queryAllByTestId(`icon-${name}`, { includeHiddenElements: true }).length;
  expect([count('compass'), count('storefront'), count('file-text'), count('user')]).toEqual([1, 1, 1, 1]);
});
