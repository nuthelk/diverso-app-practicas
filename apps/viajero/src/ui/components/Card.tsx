import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Radii, useTheme } from '@/ui/theme';

/** Radio de cada tipo de tarjeta (S2): grande 28, de lista 26, interna 22. */
export type CardVariant = 'large' | 'list' | 'inner';

const radiusOf: Record<CardVariant, number> = {
  large: Radii.card,
  list: Radii.listCard,
  inner: Radii.innerCard,
};

export interface CardProps {
  children?: ReactNode;
  variant?: CardVariant;
  /**
   * Tarjeta que flota sobre la página (el formulario del registro y del login): lleva la sombra
   * `floating` y, en claro, ningún borde. En oscuro la sombra ya trae su borde de 1 px.
   */
  floating?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Tarjeta Niebla: superficie (`surface`) con borde de 1 px (`border`). La sombra es solo de las
 * que flotan (S2: «sombras solo en flotantes»). El relleno lo pone cada sitio.
 */
export function Card({ children, variant = 'large', floating = false, style, testID }: CardProps) {
  const theme = useTheme();
  const p = theme.palette;
  return (
    <View
      testID={testID}
      style={[
        { backgroundColor: p.surface, borderRadius: radiusOf[variant] },
        floating ? theme.shadows.floating : { borderWidth: 1, borderColor: p.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}
