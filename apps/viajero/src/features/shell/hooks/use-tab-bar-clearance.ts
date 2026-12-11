import { useBottomTabBarHeight } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Alto de la píldora de la barra de pestañas flotante (S3, `FinalTabBar`). */
export const TAB_BAR_HEIGHT = 64;

/** Separación de la barra a los lados y abajo, sin contar la zona segura. */
export const TAB_BAR_INSET = 16;

/**
 * Aire entre el final del contenido y la barra: 64 + 16 + 32 = 112, el `padding-bottom` de las
 * listas de Explorar, Agencias, Reservas y Perfil en los mockups (y el `bottom` del aviso de Perfil).
 */
export const TAB_BAR_BREATHING_ROOM = 32;

/** Distancia de la barra al borde inferior: 16, o la zona segura si es mayor (D-b). */
export function tabBarBottomOffset(bottomInset: number): number {
  return Math.max(TAB_BAR_INSET, bottomInset);
}

/** Alto de la barra + su separación del borde + [breathingRoom]. */
export function tabBarClearance(barHeight: number, bottomInset: number, breathingRoom: number = TAB_BAR_BREATHING_ROOM): number {
  return barHeight + tabBarBottomOffset(bottomInset) + breathingRoom;
}

/**
 * Padding inferior que necesita el contenido de una pestaña para que su último ítem quede por
 * encima de la barra flotante: las escenas ocupan toda la pantalla y la barra pasa por encima (D-b).
 * Toma el alto que informa la barra (`useBottomTabBarHeight`), así que solo vale dentro de `(tabs)`
 * y fuera lanza. [breathingRoom]: aire sobre la barra; con 0 da justo lo que la barra tapa (para lo
 * que se apoya sobre ella, como la bandeja de comparar).
 */
export function useTabBarClearance(breathingRoom: number = TAB_BAR_BREATHING_ROOM): number {
  const barHeight = useBottomTabBarHeight();
  const { bottom } = useSafeAreaInsets();
  return tabBarClearance(barHeight, bottom, breathingRoom);
}
