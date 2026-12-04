import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import type { StyleProp, TextStyle } from 'react-native';

import { useTheme } from '@/ui/theme';

/**
 * Íconos de la app.
 *
 * Niebla (nombres en kebab-case, como Feather): `Feather` de @expo/vector-icons (FE), con el trazo 2
 * redondeado del mockup, y `MaterialCommunityIcons` (MCI) para lo que Feather no tiene: la tienda
 * (`storefront-outline`), la estrella llena, el escudo con check o alerta, el matraz y las flechas
 * de comparar y ordenar (D-d).
 *
 * De la versión Flutter (`Icons.luggage_rounded` → `luggage_rounded`) quedan los dos que aún se
 * usan (la 404 y la foto de una reserva sin foto), con el glifo filled de MaterialIcons (MI); T20
 * borró los demás.
 *
 * Cada glifo está tipado contra el mapa de su fuente: un nombre que no existe no compila.
 */
type IconFamily = 'FE' | 'MCI' | 'MI';

type Glyph =
  | readonly ['FE', ComponentProps<typeof Feather>['name']]
  | readonly ['MCI', ComponentProps<typeof MaterialCommunityIcons>['name']]
  | readonly ['MI', ComponentProps<typeof MaterialIcons>['name']];

const iconMap = {
  // Niebla.
  'alert-circle': ['FE', 'alert-circle'],
  'arrow-left': ['FE', 'arrow-left'],
  calendar: ['FE', 'calendar'],
  camera: ['FE', 'camera'],
  check: ['FE', 'check'],
  'chevron-down': ['FE', 'chevron-down'],
  'chevron-left': ['FE', 'chevron-left'],
  'chevron-right': ['FE', 'chevron-right'],
  clock: ['FE', 'clock'],
  compare: ['MCI', 'swap-horizontal'],
  compass: ['FE', 'compass'],
  copy: ['FE', 'copy'],
  'credit-card': ['FE', 'credit-card'],
  edit: ['FE', 'edit-2'],
  'external-link': ['FE', 'external-link'],
  eye: ['FE', 'eye'],
  'eye-off': ['FE', 'eye-off'],
  'file-text': ['FE', 'file-text'],
  flask: ['MCI', 'flask-outline'],
  image: ['FE', 'image'],
  info: ['FE', 'info'],
  lock: ['FE', 'lock'],
  'log-out': ['FE', 'log-out'],
  mail: ['FE', 'mail'],
  'map-pin': ['FE', 'map-pin'],
  'message-circle': ['FE', 'message-circle'],
  minus: ['FE', 'minus'],
  moon: ['FE', 'moon'],
  navigation: ['FE', 'navigation'],
  phone: ['FE', 'phone'],
  plus: ['FE', 'plus'],
  'rotate-ccw': ['FE', 'rotate-ccw'],
  search: ['FE', 'search'],
  send: ['FE', 'send'],
  shield: ['FE', 'shield'],
  'shield-alert': ['MCI', 'shield-alert-outline'],
  'shield-check': ['MCI', 'shield-check-outline'],
  sliders: ['FE', 'sliders'],
  smartphone: ['FE', 'smartphone'],
  sort: ['MCI', 'swap-vertical'],
  star: ['MCI', 'star'],
  storefront: ['MCI', 'storefront-outline'],
  sun: ['FE', 'sun'],
  trash: ['FE', 'trash-2'],
  user: ['FE', 'user'],
  users: ['FE', 'users'],
  'wifi-off': ['FE', 'wifi-off'],
  x: ['FE', 'x'],
  // Nombres de la versión Flutter que siguen en uso (MaterialIcons «filled»).
  explore_off_rounded: ['MI', 'explore-off'],
  luggage_rounded: ['MI', 'luggage'],
} as const satisfies Record<string, Glyph>;

/** Íconos de la app: los de Niebla (kebab-case) y los dos de la versión Flutter (snake_case). */
export type IconName = keyof typeof iconMap;

/** Todos los nombres (para recorrerlos en las pruebas). */
export const iconNames = Object.keys(iconMap) as IconName[];

export interface IconProps {
  name: IconName;
  /** 24 por defecto (IconTheme de Material). */
  size?: number;
  /** Por defecto `muted` de la paleta. */
  color?: string;
  style?: StyleProp<TextStyle>;
  /** Por defecto `icon-<nombre>` (equivalente a `find.byIcon` en los tests). */
  testID?: string;
}

/** Ícono decorativo (oculto a lectores de pantalla, como `Icon` sin `semanticLabel`). */
export function Icon({ name, size = 24, color, style, testID }: IconProps) {
  const theme = useTheme();
  const glyph: Glyph = iconMap[name];
  const props = {
    size,
    color: color ?? theme.palette.muted,
    style,
    testID: testID ?? `icon-${name}`,
    accessible: false,
    importantForAccessibility: 'no' as const,
    accessibilityElementsHidden: true,
  };
  switch (glyph[0]) {
    case 'FE':
      return <Feather name={glyph[1]} {...props} />;
    case 'MCI':
      return <MaterialCommunityIcons name={glyph[1]} {...props} />;
    case 'MI':
      return <MaterialIcons name={glyph[1]} {...props} />;
  }
}

/** Familia y glifo de @expo/vector-icons de un ícono. */
export function glyphOf(name: IconName): readonly [IconFamily, string] {
  return iconMap[name];
}
