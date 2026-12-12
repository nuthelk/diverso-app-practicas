import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { manropeFamily, Radii, touchSlop, useTheme, type TypeStyle } from '@/ui/theme';

import { Icon } from './Icon';
import { Text } from './Text';

const BOX = 22;
/** 13/500/19 del registro (`small`) y 14/500/21 de la tarjeta del consentimiento (`regular`). */
const labelTypes = {
  small: { fontSize: 13, fontFamily: manropeFamily('500'), lineHeight: 19, letterSpacing: 0 },
  regular: { fontSize: 14, fontFamily: manropeFamily('500'), lineHeight: 21, letterSpacing: 0 },
} as const satisfies Record<string, TypeStyle & { lineHeight: number }>;

export type CheckboxTextSize = keyof typeof labelTypes;

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Nombre accesible (el texto completo, sin enlaces). */
  label: string;
  /** Texto visible (puede llevar enlaces). Sin él se muestra `label`. */
  children?: ReactNode;
  /** Pendiente tras un intento de envío: el borde pasa a `danger`. */
  error?: boolean;
  /** Tamaño del texto: 13/19 (registro, por defecto) o 14/21 (consentimiento). */
  textSize?: CheckboxTextSize;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Casilla Niebla: caja de 22 y radio 7; sin marcar, borde 2 `checkboxBorder` sobre `surface`;
 * marcada, `inverse` con el check `onInverse`. Toda la fila se toca y para el lector de pantalla es UNA
 * casilla; la caja llega a 44 de alto táctil sin cambiar el dibujo.
 */
export function Checkbox({
  checked,
  onChange,
  label,
  children,
  error = false,
  textSize = 'small',
  disabled = false,
  style,
  testID,
}: CheckboxProps) {
  const p = useTheme().palette;
  const slop = touchSlop(BOX);
  const type = labelTypes[textSize];
  return (
    <Pressable
      testID={testID}
      onPress={() => onChange(!checked)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      hitSlop={{ top: slop, bottom: slop }}
      style={[styles.row, { opacity: disabled ? 0.5 : 1 }, style]}
    >
      <View
        testID={testID ? `${testID}-box` : 'checkbox-box'}
        style={[
          styles.box,
          checked
            ? { backgroundColor: p.inverse, borderColor: p.inverse }
            : { backgroundColor: p.surface, borderColor: error ? p.danger : p.checkboxBorder },
        ]}
      >
        {checked ? <Icon name="check" size={15} color={p.onInverse} /> : null}
      </View>
      {/* La primera línea queda centrada con la caja. */}
      <Text height={null} style={[type, styles.label, { marginTop: (BOX - type.lineHeight) / 2, color: p.body }]}>
        {children ?? label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  box: {
    width: BOX,
    height: BOX,
    borderRadius: Radii.checkbox,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1 },
});
