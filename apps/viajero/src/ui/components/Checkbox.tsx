import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { manropeFamily, Radii, touchSlop, useTheme, type TypeStyle } from '@/ui/theme';

import { Icon } from './Icon';
import { Text } from './Text';

const BOX = 22;
/** 13/500/19 del texto de las casillas del registro. */
const labelType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('500'), lineHeight: 19, letterSpacing: 0 };

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Nombre accesible (el texto completo, sin enlaces). */
  label: string;
  /** Texto visible (puede llevar enlaces). Sin él se muestra `label`. */
  children?: ReactNode;
  /** Pendiente tras un intento de envío: el borde pasa a `danger`. */
  error?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Casilla Niebla: caja de 22 y radio 7; sin marcar, borde 2 `checkboxBorder` sobre `surface`;
 * marcada, `brand` con el check `onBrand`. Toda la fila se toca y para el lector de pantalla es UNA
 * casilla; la caja llega a 44 de alto táctil sin cambiar el dibujo.
 */
export function Checkbox({ checked, onChange, label, children, error = false, disabled = false, style, testID }: CheckboxProps) {
  const p = useTheme().palette;
  const slop = touchSlop(BOX);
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
            ? { backgroundColor: p.brand, borderColor: p.brand }
            : { backgroundColor: p.surface, borderColor: error ? p.danger : p.checkboxBorder },
        ]}
      >
        {checked ? <Icon name="check" size={15} color={p.onBrand} /> : null}
      </View>
      <Text height={null} style={[labelType, styles.label, { color: p.body }]}>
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
  // La primera línea (19) queda centrada con la caja (22).
  label: { flex: 1, marginTop: (BOX - 19) / 2 },
});
