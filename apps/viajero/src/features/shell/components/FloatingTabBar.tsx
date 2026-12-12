import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { use } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { Icon, type IconName } from '@/ui/components';
import { easingFor, pillRadius, Timings, TypeScale, useReduceMotion, useTheme } from '@/ui/theme';

import { TAB_BAR_HEIGHT, TAB_BAR_INSET, tabBarBottomOffset } from '../hooks/use-tab-bar-clearance';

/** Destinos del shell en el orden de la marca (los nombres son los archivos de `src/app/(tabs)`). */
export const TABS: readonly { routeName: string; label: string; icon: IconName }[] = [
  { routeName: 'index', label: 'Explorar', icon: 'compass' },
  { routeName: 'agencias', label: 'Agencias', icon: 'storefront' },
  { routeName: 'reservas', label: 'Reservas', icon: 'file-text' },
  { routeName: 'perfil', label: 'Perfil', icon: 'user' },
];

/** Medidas de `FinalTabBar`: pestañas de 48 (radio 24) con 18/14 de padding, mínimo 52, ícono 21. */
const TAB_HEIGHT = 48;
const ACTIVE_PADDING = 18;
const INACTIVE_PADDING = 14;
const TAB_MIN_WIDTH = 52;
const ICON_SIZE = 21;
/** Padding horizontal de la píldora. El vertical lo resuelve el centrado: con el borde de 1 del oscuro no se desborda. */
const BAR_PADDING = 8;

/**
 * Transición de las pestañas al cambiar la activa: la píldora crece hasta su ancho con etiqueta y
 * las demás se corren, con la curva y la duración del thumb del segmentado (420 ms
 * `(.3,1.25,.5,1)`: el mismo gesto de «la selección se desliza»; el mockup no anima la barra). Una
 * sola instancia: un `layout` nuevo en cada render volvería a registrar la animación.
 */
const tabTransition = LinearTransition.duration(Timings.segmented.duration).easing(easingFor(Timings.segmented.easing));

/** `layout` de cada pestaña; con reduce motion ninguno (el cambio es inmediato). */
export function tabLayoutTransition(reduceMotion: boolean): LinearTransition | undefined {
  return reduceMotion ? undefined : tabTransition;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Barra de pestañas flotante Niebla (S3, `FinalTabBar`, D-b): píldora `surface` de 64 con radio 32
 * y la sombra `tabBar`, a 16 de los lados y a 16 de abajo (o la zona segura si es mayor). Es
 * absoluta y hermana de las escenas, así que no ocupa lugar: el contenido pasa por debajo y cada
 * lista deja `useTabBarClearance()` de aire. Informa su alto al navegador
 * (`BottomTabBarHeightCallbackContext`), de donde lo lee ese hook.
 *
 * La activa es una píldora `activeTab` con ícono y etiqueta 14/800 `ink`; las demás, solo el ícono 21
 * `muted` con su nombre accesible. Dibuja en el orden de la marca (`TABS`) y busca cada ruta por
 * nombre: Expo Router guarda las pestañas en su orden canónico y declararlas en otro orden hacía que
 * despachara ROUTE_NAMES_CHANGED. Tocar la activa no hace nada (cada pestaña es una sola pantalla).
 */
export function FloatingTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();
  const p = theme.palette;
  const layout = tabLayoutTransition(useReduceMotion());
  const onHeightChange = use(BottomTabBarHeightCallbackContext);

  const handleLayout = (event: LayoutChangeEvent) => onHeightChange?.(event.nativeEvent.layout.height);

  return (
    <View
      testID="tab-bar"
      accessibilityRole="tablist"
      onLayout={handleLayout}
      style={[styles.bar, { bottom: tabBarBottomOffset(insets.bottom), backgroundColor: p.surface }, theme.shadows.tabBar]}
    >
      {TABS.map((tab) => {
        const route = state.routes.find((r) => r.name === tab.routeName);
        if (!route) return null;
        const active = state.routes[state.index]?.key === route.key;
        const color = active ? p.ink : p.muted;
        const handlePress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!active && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <AnimatedPressable
            key={route.key}
            layout={layout}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active }}
            onPress={handlePress}
            style={[
              styles.tab,
              {
                paddingHorizontal: active ? ACTIVE_PADDING : INACTIVE_PADDING,
                backgroundColor: active ? p.activeTab : 'transparent',
              },
            ]}
          >
            <Icon name={tab.icon} size={ICON_SIZE} color={color} />
            {active ? (
              <Text numberOfLines={1} style={[TypeScale.tabLabel, { color }]}>
                {tab.label}
              </Text>
            ) : null}
          </AnimatedPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: TAB_BAR_INSET,
    right: TAB_BAR_INSET,
    height: TAB_BAR_HEIGHT,
    borderRadius: pillRadius(TAB_BAR_HEIGHT),
    paddingHorizontal: BAR_PADDING,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tab: {
    height: TAB_HEIGHT,
    minWidth: TAB_MIN_WIDTH,
    borderRadius: pillRadius(TAB_HEIGHT),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    // Mientras la píldora crece la etiqueta ya mide lo final: el recorte la va descubriendo.
    overflow: 'hidden',
  },
});
