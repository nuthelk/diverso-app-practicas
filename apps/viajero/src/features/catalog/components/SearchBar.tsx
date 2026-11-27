import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { IconButton, Icon } from '@/ui/components';
import { manropeFamily, pillRadius, useTheme, type TypeStyle } from '@/ui/theme';

/**
 * - `surface` (Explorar 52, listas de planes 50): píldora blanca con borde `borderStrong`; al
 *   enfocar, borde de la marca y halo (`FinalPlanesAgencia`).
 * - `filled` (buscador de destinos de Filtros, 48): relleno `background`, sin borde.
 */
export type SearchBarTone = 'surface' | 'filled';

export interface SearchBarProps
  extends Omit<TextInputProps, 'style' | 'value' | 'onChangeText' | 'placeholderTextColor' | 'accessibilityLabel'> {
  value: string;
  onChangeText: (text: string) => void;
  /** Nombre del campo para el lector de pantalla («Buscar planes»). */
  accessibilityLabel: string;
  tone?: SearchBarTone;
  height?: number;
  /** Con texto, botón ✕ a la derecha («Borrar búsqueda»). */
  onClear?: () => void;
  clearLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** 15/500 del mockup; el `TextInput` no pasa por `Text`: la familia va a mano. */
const inputType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('500'), letterSpacing: 0 };

const tones: Record<SearchBarTone, { iconSize: number; gap: number; paddingLeft: number }> = {
  surface: { iconSize: 20, gap: 12, paddingLeft: 18 },
  filled: { iconSize: 18, gap: 10, paddingLeft: 16 },
};

/**
 * Buscador en píldora: lupa, campo de una línea y, con texto, el ✕ que lo borra. Toda la píldora
 * enfoca el campo. Lo usan Explorar, la hoja de Filtros y las listas de planes (T8).
 */
export function SearchBar({
  value,
  onChangeText,
  accessibilityLabel,
  tone = 'surface',
  height = 52,
  onClear,
  clearLabel = 'Borrar búsqueda',
  style,
  testID,
  onFocus,
  onBlur,
  ...rest
}: SearchBarProps) {
  const theme = useTheme();
  const p = theme.palette;
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const spec = tones[tone];
  const isSurface = tone === 'surface';
  const showClear = onClear !== undefined && value !== '';

  return (
    <Pressable
      accessible={false}
      onPress={() => inputRef.current?.focus()}
      style={[
        styles.box,
        {
          height,
          borderRadius: pillRadius(height),
          gap: spec.gap,
          paddingLeft: spec.paddingLeft,
          paddingRight: showClear ? 4 : spec.paddingLeft,
          backgroundColor: isSurface ? p.surface : p.background,
          borderColor: isSurface ? (focused ? p.brand : p.borderStrong) : 'transparent',
        },
        isSurface && focused ? theme.shadows.focusRing : null,
        style,
      ]}
    >
      <Icon name="search" size={spec.iconSize} color={p.muted} />
      <TextInput
        {...rest}
        ref={inputRef}
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={accessibilityLabel}
        placeholderTextColor={p.muted}
        cursorColor={p.brand}
        selectionColor={p.brand}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, inputType, { color: p.ink }]}
      />
      {showClear ? <IconButton variant="plain" icon="x" iconSize={18} accessibilityLabel={clearLabel} onPress={onClear} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  input: { flex: 1, minWidth: 0, padding: 0, margin: 0 },
});
