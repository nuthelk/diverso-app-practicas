import { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { manropeFamily, pillRadius, touchSlop, useTheme, type TypeStyle } from '@/ui/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

const STEP = 40;
const valueType: TypeStyle = { fontSize: 18, fontFamily: manropeFamily('800'), letterSpacing: 0 };

function StepButton({
  icon,
  label,
  enabled,
  onPress,
  filled,
}: {
  icon: IconName;
  label: string;
  enabled: boolean;
  onPress: () => void;
  /** `+` relleno (`inverse`); `−` contorneado. */
  filled: boolean;
}) {
  const p = useTheme().palette;
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={touchSlop(STEP)}
      style={[
        styles.step,
        filled
          ? { backgroundColor: p.inverse }
          : { backgroundColor: p.surface, borderWidth: 1.5, borderColor: p.borderStrong },
        { opacity: enabled ? (pressed ? 0.8 : 1) : 0.5 },
      ]}
    >
      <Icon name={icon} size={20} color={filled ? p.onInverse : p.ink} />
    </Pressable>
  );
}

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  /** 1 por defecto: no se reserva para nadie. */
  min?: number;
  /** Los cupos de la salida (checkout) o el mínimo de cupos entre los planes (comparador). */
  max: number;
  decrementLabel?: string;
  incrementLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * «¿Cuántos viajan?»: − contorneado, el valor 18/800 y + relleno en tinta, de a uno y entre [min] y [max]
 * (en un límite su botón queda deshabilitado). El valor se anuncia al cambiar.
 */
export function Stepper({
  value,
  onChange,
  min = 1,
  max,
  decrementLabel = 'Quitar una persona',
  incrementLabel = 'Agregar una persona',
  style,
  testID,
}: StepperProps) {
  const p = useTheme().palette;
  const canDecrement = value > min;
  const canIncrement = value < max;
  return (
    <View testID={testID} style={[styles.row, style]}>
      <StepButton
        icon="minus"
        label={decrementLabel}
        enabled={canDecrement}
        onPress={() => onChange(Math.max(min, value - 1))}
        filled={false}
      />
      <Text height={null} accessibilityLiveRegion="polite" style={[valueType, styles.value, { color: p.ink }]}>
        {String(value)}
      </Text>
      <StepButton
        icon="plus"
        label={incrementLabel}
        enabled={canIncrement}
        onPress={() => onChange(Math.min(max, value + 1))}
        filled
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  step: { width: STEP, height: STEP, borderRadius: pillRadius(STEP), alignItems: 'center', justifyContent: 'center' },
  value: { minWidth: 18, textAlign: 'center' },
});
