import { useState } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { pillRadius, touchSlop, useTheme, type Palette } from '@/ui/theme';

import { Icon, type IconName } from './Icon';

/**
 * - `tonal` (44): «Volver» de las pantallas, «Apariencia» del login.
 * - `glass` (48): botones sobre una foto (volver, comparar).
 * - `plain` (44): la acción dentro de un campo («Mostrar contraseña»).
 */
export type IconButtonVariant = 'tonal' | 'glass' | 'plain';

const defaultSize: Record<IconButtonVariant, number> = { tonal: 44, glass: 48, plain: 44 };

function colorsOf(variant: IconButtonVariant, p: Palette): { background: string; content: string } {
  switch (variant) {
    case 'tonal':
      return { background: p.tonal, content: p.ink };
    case 'glass':
      return { background: p.glassButton, content: p.ink };
    case 'plain':
      return { background: 'transparent', content: p.muted };
  }
}

export interface IconButtonProps {
  icon: IconName;
  /** Obligatoria: un botón de solo ícono no tiene otro nombre para el lector de pantalla. */
  accessibilityLabel: string;
  onPress?: () => void;
  variant?: IconButtonVariant;
  /** Diámetro (por defecto 44, o 48 el glass): el botón Filtros mide 50–52. */
  size?: number;
  iconSize?: number;
  /** Para el ícono sobre `tonal` que va en `inkSecondary` («Apariencia»). */
  iconColor?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Botón redondo de solo ícono (ícono de 20, trazo 2 de Feather). */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  variant = 'tonal',
  size,
  iconSize = 20,
  iconColor,
  disabled = false,
  style,
  testID,
}: IconButtonProps) {
  const theme = useTheme();
  const [pressed, setPressed] = useState(false);
  const diameter = size ?? defaultSize[variant];
  const colors = colorsOf(variant, theme.palette);
  const slop = touchSlop(diameter);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={slop > 0 ? slop : undefined}
      style={[
        styles.button,
        {
          width: diameter,
          height: diameter,
          borderRadius: pillRadius(diameter),
          backgroundColor: colors.background,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={iconColor ?? colors.content} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center' },
});
