import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { manropeFamily, pillRadius, useTheme, type Palette, type TypeStyle } from '@/ui/theme';

import { Text } from './Text';

/**
 * Tono de la píldora. De la reserva: `confirmed`, `pending`, `cancelled`, `completed`; de los cupos
 * de una salida: `available` («22 cupos»), `fewSpots` («Últimos 8 cupos»), `soldOut` («Agotado»).
 */
export type StatusTone = 'confirmed' | 'pending' | 'cancelled' | 'completed' | 'available' | 'fewSpots' | 'soldOut';

/** `regular` 28 (sobre la foto de la reserva), `small` 22 (cupos en «Elige la fecha»). */
export type StatusPillSize = 'regular' | 'small';

/**
 * Fondo y texto de cada tono (`FinalReservas`, `FinalPlan`). Verde solo «Confirmada», que es el estado
 * positivo; los cupos son un dato y van neutros. «Pendiente» no tiene mockup: ámbar de aviso.
 * Exportado para quien funde el cambio de tono (el estado del detalle de la reserva al cancelar).
 */
export function statusPillColors(tone: StatusTone, p: Palette): [background: string, content: string] {
  switch (tone) {
    case 'confirmed':
      return [p.mint, p.onMint];
    case 'pending':
    case 'fewSpots':
      return [p.warning, p.onWarning];
    case 'cancelled':
      return [p.dangerContainer, p.onDangerContainer];
    case 'completed':
    case 'available':
      return [p.tonal, p.inkSecondary];
    case 'soldOut':
      return [p.divider, p.muted];
  }
}

const sizes: Record<StatusPillSize, { height: number; paddingHorizontal: number }> = {
  regular: { height: 28, paddingHorizontal: 10 },
  small: { height: 22, paddingHorizontal: 8 },
};

const labelType: TypeStyle = { fontSize: 12, fontFamily: manropeFamily('800'), letterSpacing: 0 };

export interface StatusPillProps {
  tone: StatusTone;
  label: string;
  size?: StatusPillSize;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Píldora de estado (solo informa: no es un control). Texto 12/800 con contraste ≥ 4,5:1. */
export function StatusPill({ tone, label, size = 'regular', style, testID }: StatusPillProps) {
  const [background, content] = statusPillColors(tone, useTheme().palette);
  const { height, paddingHorizontal } = sizes[size];
  return (
    <View
      testID={testID}
      style={[styles.pill, { height, paddingHorizontal, borderRadius: pillRadius(height), backgroundColor: background }, style]}
    >
      <Text height={null} numberOfLines={1} style={[labelType, { color: content }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
});
