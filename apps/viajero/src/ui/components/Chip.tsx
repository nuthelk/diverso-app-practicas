import { useEffect } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { pillRadius, timingConfig, Timings, touchSlop, TypeScale, useReduceMotion, useTheme } from '@/ui/theme';

import { mixColor } from './motion/mix-color';
import { PressableScale } from './motion/PressableScale';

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
 * elegido se invierte (fondo y borde `ink`, texto `surface`) y lo anuncia como `selected`. Al
 * elegirlo los colores se funden en 220 ms (el mockup usa la enfática para el fondo y `ease` para
 * texto y borde: va la enfática en los tres, la diferencia no se ve en 220 ms); presionado se achica
 * a .96 en 120 ms. Con reduce motion, cambio inmediato y sin escala.
 */
export function Chip({ label, selected = false, onPress, size = 'regular', accessibilityLabel, style, testID }: ChipProps) {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  const { height, paddingHorizontal } = sizes[size];
  const slop = touchSlop(height);
  const selection = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    selection.set(withTiming(selected ? 1 : 0, timingConfig(Timings.chip, reduceMotion)));
  }, [selected, reduceMotion, selection]);

  const { surface, ink, borderStrong } = p;
  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: mixColor(selection.get(), surface, ink),
    borderColor: mixColor(selection.get(), borderStrong, ink),
  }));
  const labelStyle = useAnimatedStyle(() => ({ color: mixColor(selection.get(), ink, surface) }));

  return (
    <PressableScale
      scale="chip"
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      hitSlop={slop > 0 ? { top: slop, bottom: slop } : undefined}
      style={[styles.chip, { height, paddingHorizontal, borderRadius: pillRadius(height) }, boxStyle, style]}
    >
      <Animated.Text numberOfLines={1} style={[TypeScale.chip, labelStyle]}>
        {label}
      </Animated.Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
