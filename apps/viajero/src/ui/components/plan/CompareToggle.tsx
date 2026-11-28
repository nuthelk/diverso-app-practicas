import { useState } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { pillRadius, touchSlop, useTheme } from '@/ui/theme';

import { Icon } from '../Icon';

/** Diámetro del botón de comparar sobre la foto de la tarjeta (`FinalExplorar`). */
export const COMPARE_TOGGLE_SIZE = 40;

export const COMPARE_ADD_LABEL = 'Agregar a comparar';
export const COMPARE_REMOVE_LABEL = 'Quitar de comparar';

/**
 * Nombre del botón: la acción y el plan («Agregar a comparar: Comuna 13 y memoria»). En Explorar y
 * en las listas hay varios a la vez, y sin el plan el lector diría lo mismo en todos.
 */
export function compareToggleLabel(selected: boolean, planTitle: string): string {
  return `${selected ? COMPARE_REMOVE_LABEL : COMPARE_ADD_LABEL}: ${planTitle}`;
}

/** Flechas de 18 en el de 40 (tarjetas) y de 20 en el de 48 (la foto de la ficha, `FinalPlan`). */
const iconSizeFor = (size: number) => (size >= 48 ? 20 : 18);

export interface CompareToggleProps {
  /** El título del plan que agrega o quita: va en el nombre accesible. */
  planTitle: string;
  /** El plan ya está en la selección para comparar. */
  selected: boolean;
  onPress: () => void;
  /** Diámetro: 40 en las tarjetas, 48 sobre la foto de la ficha. */
  size?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Botón de comparar sobre la foto: de vidrio (`glassButton`) con las flechas en `ink`. El mockup
 * no dibuja el estado elegido: va en la marca con un check (como la tarjeta vieja), el nombre pasa a
 * «Quitar de comparar: {plan}» y se anuncia `selected` (el `aria-pressed` del mockup). El nombre
 * lleva el plan ([compareToggleLabel]): hay varios en pantalla.
 *
 * Va SIEMPRE como hermano del botón de la tarjeta, superpuesto, nunca adentro: en web un `Pressable`
 * es un `<button>` y uno dentro de otro es HTML inválido que el teclado y el lector no alcanzan (L16
 * de la migración).
 */
export function CompareToggle({ planTitle, selected, onPress, size = COMPARE_TOGGLE_SIZE, style, testID }: CompareToggleProps) {
  const p = useTheme().palette;
  const [pressed, setPressed] = useState(false);
  const iconSize = iconSizeFor(size);
  const slop = touchSlop(size);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessibilityRole="button"
      accessibilityLabel={compareToggleLabel(selected, planTitle)}
      accessibilityState={{ selected }}
      hitSlop={slop > 0 ? slop : undefined}
      style={[
        styles.button,
        { width: size, height: size, borderRadius: pillRadius(size) },
        { backgroundColor: selected ? p.brand : p.glassButton, opacity: pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {selected ? (
        <Icon name="check" size={iconSize} color={p.onBrand} />
      ) : (
        <Icon name="compare" size={iconSize} color={p.ink} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center' },
});
