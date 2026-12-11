import { Tabs } from 'expo-router/js-tabs';

import { useTheme } from '@/ui/theme';

import { FloatingTabBar, TABS } from '../components/FloatingTabBar';
import { TAB_BAR_HEIGHT } from '../hooks/use-tab-bar-clearance';

/**
 * Shell de pestañas (layout de `src/app/(tabs)`): Explorar `/`, Agencias, Reservas y Perfil con
 * la barra flotante Niebla (D-b). Cada pestaña conserva su estado al cambiar (se montan la primera
 * vez y no se desmontan, como el `StatefulShellRoute.indexedStack`) y el cambio es fade-through.
 * Las escenas ocupan toda la pantalla y la barra pasa por encima: cada lista deja abajo
 * `useTabBarClearance()`.
 *
 * El consentimiento no se pide aquí: lo decide el guard de la raíz (`AppNavigation`).
 */
/**
 * Orden en que se DECLARAN las pestañas: el mismo en que Expo Router arma su estado inicial. Si
 * difiere, React Navigation despacha ROUTE_NAMES_CHANGED al arrancar y, como la acción apunta a una
 * key que ya no existe, en desarrollo sale un error rojo. El orden VISUAL lo pone la barra (TABS).
 */
const NAVIGATOR_ORDER = ['index', 'perfil', 'agencias', 'reservas'] as const;

export function AppShell() {
  const theme = useTheme();
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: theme.pageBackground },
        // Solo para el primer cuadro: el navegador estima el alto de la barra con `tabBarStyle.height`
        // hasta que la barra informa el medido (sin esto serían 49 + inset y la holgura saltaría).
        tabBarStyle: { height: TAB_BAR_HEIGHT },
      }}
    >
      {NAVIGATOR_ORDER.map((routeName) => (
        <Tabs.Screen key={routeName} name={routeName} options={{ title: TABS.find((d) => d.routeName === routeName)?.label }} />
      ))}
    </Tabs>
  );
}
