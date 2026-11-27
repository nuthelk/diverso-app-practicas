import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { pillRadius, touchSlop, TypeScale, useTheme } from '@/ui/theme';

import { Text } from './Text';

/** `regular` 40 (Explorar), `small` 38 (listas de planes). */
export type ChipSize = 'regular' | 'small';

const sizes: Record<ChipSize, { height: number; paddingHorizontal: number }> = {
  regular: { height: 40, paddingHorizontal: 16 },
  small: { height: 38, paddingHorizontal: 14 },
};

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  size?: ChipSize;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Chip de filtro Niebla: píldora `surface` con borde 1 `borderStrong` y texto 14/700 `ink`; el
 * elegido se invierte (fondo y borde `ink`, texto `surface`) y lo anuncia como `selected`. La
 * presión (.96) y el fundido de color los agrega T3.
 */
export function Chip({ label, selected = false, onPress, size = 'regular', accessibilityLabel, style, testID }: ChipProps) {
  const p = useTheme().palette;
  const { height, paddingHorizontal } = sizes[size];
  const slop = touchSlop(height);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      hitSlop={slop > 0 ? { top: slop, bottom: slop } : undefined}
      style={[
        styles.chip,
        {
          height,
          paddingHorizontal,
          borderRadius: pillRadius(height),
          backgroundColor: selected ? p.ink : p.surface,
          borderColor: selected ? p.ink : p.borderStrong,
        },
        style,
      ]}
    >
      <Text height={null} numberOfLines={1} style={[TypeScale.chip, { color: selected ? p.surface : p.ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
