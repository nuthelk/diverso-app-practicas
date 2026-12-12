import { fireEvent, screen } from '@testing-library/react-native';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { StyleSheet } from 'react-native';
import { LinearTransition } from 'react-native-reanimated';

import { FloatingTabBar, tabLayoutTransition } from '@/features/shell/components/FloatingTabBar';
import { darkPalette, darkShadows, lightPalette, lightShadows, TypeScale } from '@/ui/theme';

import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { icon, renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * Barra de pestañas flotante Niebla (S3, `FinalTabBar`): píldora `surface` de 64 a 16 de los lados
 * y de abajo (o la zona segura), radio 32 y sombra `tabBar`; la activa es una píldora menta con
 * ícono y etiqueta 14/800, las demás solo ícono 21 `muted` con su nombre accesible. El navegador
 * guarda las rutas en el orden canónico de Expo Router (index, perfil, agencias, reservas): la barra
 * las dibuja en el de la marca y navega por nombre.
 */

const NAVIGATOR_ROUTES = ['index', 'perfil', 'agencias', 'reservas'];

function setup(
  active: string,
  { bottomInset = 0, defaultPrevented = false }: { bottomInset?: number; defaultPrevented?: boolean } = {},
) {
  const routes = NAVIGATOR_ROUTES.map((name) => ({ key: `${name}-k`, name }));
  const navigateToTab = jest.fn();
  const emit = jest.fn(() => ({ defaultPrevented }));
  const props = {
    state: { index: NAVIGATOR_ROUTES.indexOf(active), routes },
    descriptors: {},
    emitter: { emit },
    navigateToTab,
    insets: { top: 0, right: 0, bottom: bottomInset, left: 0 },
  } as unknown as BottomTabBarProps;
  return { props, navigateToTab, emit };
}

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const bar = () => screen.getByTestId('tab-bar');
const tab = (name: string) => screen.getByRole('tab', { name });

describe('FloatingTabBar', () => {
  test('dibuja Explorar, Agencias, Reservas y Perfil aunque el navegador guarde otro orden', async () => {
    await renderWithTheme(<FloatingTabBar {...setup('index').props} />);
    expect(screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel)).toEqual(['Explorar', 'Agencias', 'Reservas', 'Perfil']);
    expect(bar().props.accessibilityRole).toBe('tablist');
  });

  test('solo la activa muestra su etiqueta y está seleccionada; las demás son solo ícono con su nombre', async () => {
    await renderWithTheme(<FloatingTabBar {...setup('perfil').props} />);

    expect(tab('Perfil')).toBeSelected();
    expect(screen.getByText('Perfil')).toBeOnTheScreen();
    for (const name of ['Explorar', 'Agencias', 'Reservas']) {
      expect(tab(name)).not.toBeSelected();
      expect(screen.queryByText(name)).toBeNull();
    }
  });

  test('tocar otra pestaña emite tabPress y navega a su ruta por nombre', async () => {
    const { props, navigateToTab, emit } = setup('perfil');
    await renderWithTheme(<FloatingTabBar {...props} />);

    await fireEvent.press(tab('Agencias'));

    expect(emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'agencias-k', canPreventDefault: true });
    expect(navigateToTab).toHaveBeenCalledWith('agencias-k');
  });

  test('tocar la activa emite tabPress pero no navega', async () => {
    const { props, navigateToTab, emit } = setup('index');
    await renderWithTheme(<FloatingTabBar {...props} />);

    await fireEvent.press(tab('Explorar'));

    expect(emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'index-k', canPreventDefault: true });
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  test('si quien escucha cancela el tabPress, no navega', async () => {
    const { props, navigateToTab } = setup('index', { defaultPrevented: true });
    await renderWithTheme(<FloatingTabBar {...props} />);

    await fireEvent.press(tab('Reservas'));

    expect(navigateToTab).not.toHaveBeenCalled();
  });

  test('informa al navegador el alto que midió (de ahí sale useTabBarClearance)', async () => {
    const onHeightChange = jest.fn();
    await renderWithTheme(
      <BottomTabBarHeightCallbackContext.Provider value={onHeightChange}>
        <FloatingTabBar {...setup('index').props} />
      </BottomTabBarHeightCallbackContext.Provider>,
    );

    await fireEvent(bar(), 'layout', { nativeEvent: { layout: { x: 16, y: 720, width: 368, height: 64 } } });

    expect(onHeightChange).toHaveBeenCalledWith(64);
  });

  test('flota: píldora de 64 a 16 de los lados y de abajo, radio 32, superficie y sombra tabBar', async () => {
    await renderWithTheme(<FloatingTabBar {...setup('index').props} />);

    expect(styleOf(bar())).toMatchObject({
      position: 'absolute',
      left: 16,
      right: 16,
      bottom: 16,
      height: 64,
      borderRadius: 32,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: lightPalette.surface,
      boxShadow: lightShadows.tabBar.boxShadow,
    });
  });

  test('con zona segura abajo se apoya sobre ella (16 o el inset, el mayor)', async () => {
    await renderWithTheme(<FloatingTabBar {...setup('index', { bottomInset: 34 }).props} />);
    expect(styleOf(bar()).bottom).toBe(34);

    await renderWithTheme(<FloatingTabBar {...setup('index', { bottomInset: 8 }).props} />);
    expect(styleOf(bar()).bottom).toBe(16);
  });

  test('la activa es una píldora `activeTab` de 48 con ícono y etiqueta 14/800 `ink`', async () => {
    await renderWithTheme(<FloatingTabBar {...setup('index').props} />);

    expect(styleOf(tab('Explorar'))).toMatchObject({
      height: 48,
      borderRadius: 24,
      paddingHorizontal: 18,
      minWidth: 52,
      backgroundColor: lightPalette.activeTab,
    });
    expect(icon('compass')).toMatchObject({ size: 21, color: lightPalette.ink });
    expect(styleOf(screen.getByText('Explorar'))).toMatchObject({
      fontSize: 14,
      fontFamily: TypeScale.tabLabel.fontFamily,
      color: lightPalette.ink,
    });
  });

  test('las inactivas: solo ícono 21 `muted`, sin fondo y con 14 de padding', async () => {
    await renderWithTheme(<FloatingTabBar {...setup('index').props} />);

    expect(styleOf(tab('Agencias'))).toMatchObject({ height: 48, paddingHorizontal: 14, minWidth: 52, backgroundColor: 'transparent' });
    expect(icon('storefront')).toMatchObject({ size: 21, color: lightPalette.muted });
    expect(icon('file-text')).toMatchObject({ size: 21, color: lightPalette.muted });
    expect(icon('user')).toMatchObject({ size: 21, color: lightPalette.muted });
  });

  test('en oscuro: superficie, píldora neutra y la sombra con borde del tema oscuro', async () => {
    await renderWithTheme(<FloatingTabBar {...setup('reservas').props} />, { mode: 'dark' });

    expect(styleOf(bar())).toMatchObject({
      backgroundColor: darkPalette.surface,
      boxShadow: darkShadows.tabBar.boxShadow,
      borderWidth: 1,
      borderColor: darkPalette.borderStrong,
      height: 64,
    });
    expect(styleOf(tab('Reservas')).backgroundColor).toBe(darkPalette.activeTab);
    expect(icon('file-text').color).toBe(darkPalette.ink);
    expect(styleOf(screen.getByText('Reservas')).color).toBe(darkPalette.ink);
    expect(icon('compass').color).toBe(darkPalette.muted);
  });
});

describe('movimiento de la píldora activa', () => {
  test('crece y las demás se corren con LinearTransition; con reduce motion, sin transición', () => {
    expect(tabLayoutTransition(false)).toBeInstanceOf(LinearTransition);
    expect(tabLayoutTransition(true)).toBeUndefined();
  });

  test('cada pestaña lleva la transición (también las inactivas: se corren cuando la activa crece)', async () => {
    await renderWithTheme(<FloatingTabBar {...setup('index').props} />);
    expect(screen.getAllByRole('tab').every((t) => t.props.layout instanceof LinearTransition)).toBe(true);
  });

  test('con reduce motion ninguna pestaña anima su layout', async () => {
    // Antes de montar: `useReduceMotion` es un almacén único que consulta una vez por suscripción.
    enableReduceMotion();
    await renderWithTheme(<FloatingTabBar {...setup('index').props} />);
    await settleReduceMotion();
    expect(screen.getAllByRole('tab').map((t) => t.props.layout)).toEqual([undefined, undefined, undefined, undefined]);
    expect(screen.getByText('Explorar')).toBeOnTheScreen();
  });
});
