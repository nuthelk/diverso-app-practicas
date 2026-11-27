import { useState } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { pillRadius, touchSlop, useTheme } from '@/ui/theme';

import { Icon } from '../Icon';

/** Diámetro del botón de comparar sobre la foto de la tarjeta (`FinalExplorar`). */
export const COMPARE_TOGGLE_SIZE = 40;

export const COMPARE_ADD_LABEL = 'Agregar a comparar';
export const COMPARE_REMOVE_LABEL = 'Quitar de comparar';

export interface CompareToggleProps {
  /** El plan ya está en la selección para comparar. */
  selected: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Botón de comparar sobre la foto: 40 de vidrio (`glassButton`) con las flechas en `ink`. El mockup
 * no dibuja el estado elegido: va en la marca con un check (como la tarjeta vieja), el nombre pasa a
 * «Quitar de comparar» y se anuncia `selected` (el `aria-pressed` del mockup).
 *
 * Va SIEMPRE como hermano del botón de la tarjeta, superpuesto, nunca adentro: en web un `Pressable`
 * es un `<button>` y uno dentro de otro es HTML inválido que el teclado y el lector no alcanzan (L16
 * de la migración).
 */
export function CompareToggle({ selected, onPress, style, testID }: CompareToggleProps) {
  const p = useTheme().palette;
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessibilityRole="button"
      accessibilityLabel={selected ? COMPARE_REMOVE_LABEL : COMPARE_ADD_LABEL}
      accessibilityState={{ selected }}
      hitSlop={touchSlop(COMPARE_TOGGLE_SIZE)}
      style={[
        styles.button,
        { backgroundColor: selected ? p.brand : p.glassButton, opacity: pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {selected ? <Icon name="check" size={18} color={p.onBrand} /> : <Icon name="compare" size={18} color={p.ink} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: COMPARE_TOGGLE_SIZE,
    height: COMPARE_TOGGLE_SIZE,
    borderRadius: pillRadius(COMPARE_TOGGLE_SIZE),
    alignItems: 'center',
    justifyContent: 'center',
  },
});
