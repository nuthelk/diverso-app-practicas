import { StyleSheet, View } from 'react-native';

import { manropeFamily, Radii, useTheme, type TypeStyle } from '@/ui/theme';

import { Text } from './Text';

/** 14/600/20 (`FinalReservaDetalle`: el aviso de cancelar ocupa dos líneas). */
const messageType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 20, letterSpacing: 0 };

export interface SnackbarProps {
  message: string;
  /** Distancia desde el fondo de su contenedor (20 sobre la barra; más si hay una barra de acciones). */
  bottomOffset?: number;
}

/**
 * Aviso flotante Niebla: fondo `inverse`, radio 16, a 16 de los bordes. Solo dibuja; cuándo se
 * muestra y cuánto dura lo decide `SnackbarHost` (`features/shared/snackbar`). Se anuncia como
 * alerta (región viva educada).
 */
export function Snackbar({ message, bottomOffset = 20 }: SnackbarProps) {
  const p = useTheme().palette;
  return (
    <View testID="snackbar-layer" pointerEvents="box-none" style={[styles.layer, { bottom: bottomOffset }]}>
      <View
        testID="snackbar"
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[styles.bubble, { backgroundColor: p.inverse }]}
      >
        <Text style={[messageType, { color: p.onInverse }]}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 16 },
  bubble: { borderRadius: Radii.snackbar, paddingVertical: 14, paddingHorizontal: 16 },
});
