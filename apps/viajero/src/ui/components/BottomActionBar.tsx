import type { ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radii, useTheme } from '@/ui/theme';

/** Relleno de arriba y aire de abajo del mockup (14 + 12 = 26). */
const PADDING_TOP = 14;
const BOTTOM_AIR = 12;

export interface BottomActionBarProps {
  children?: ReactNode;
  /** Sombra hacia arriba (`barUp`) cuando el contenido pasa por debajo (la hoja de Filtros). */
  elevated?: boolean;
  /** Acomodo de los hijos (fila del checkout, columna de la confirmación…). */
  style?: StyleProp<ViewStyle>;
  /** Para quien necesita su alto (un aviso que va encima de la barra). */
  onLayout?: (event: LayoutChangeEvent) => void;
  /**
   * Alto del teclado abierto (la barra del checkout): con edge-to-edge (SDK 58) la ventana ya no
   * se achica, así que la barra sube sola por encima de él.
   */
  keyboardHeight?: number;
  testID?: string;
}

/**
 * Barra inferior de acciones: `surface` con borde superior `border`, esquinas de 24 solo arriba y
 * relleno 14/16/26. Abajo, el inset de la barra de gestos (o el indicador de inicio) reemplaza los
 * 12 px de aire del mockup cuando es mayor: 14 + máx(12, inset); con el teclado abierto, 14 + su alto
 * si es mayor.
 */
export function BottomActionBar({ children, elevated = false, style, onLayout, keyboardHeight = 0, testID }: BottomActionBarProps) {
  const theme = useTheme();
  const p = theme.palette;
  const bottom = Math.max(useSafeAreaInsets().bottom, keyboardHeight);
  return (
    <View
      testID={testID}
      onLayout={onLayout}
      style={[
        styles.bar,
        {
          backgroundColor: p.surface,
          borderTopColor: p.border,
          paddingBottom: PADDING_TOP + Math.max(BOTTOM_AIR, bottom),
        },
        elevated ? theme.shadows.barUp : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: 1,
    borderTopLeftRadius: Radii.bar,
    borderTopRightRadius: Radii.bar,
    paddingTop: PADDING_TOP,
    paddingHorizontal: 16,
  },
});
