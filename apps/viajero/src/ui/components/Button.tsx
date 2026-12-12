import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import {
  linkStyle,
  manropeFamily,
  pillRadius,
  touchSlop,
  TypeScale,
  useTheme,
  type Palette,
  type TypeStyle,
} from '@/ui/theme';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './motion/PressableScale';
import { Text } from './Text';

/**
 * - `primary`: el CTA (`brand`): el único botón verde, uno por pantalla.
 * - `outline`: «Limpiar», «Mantener», «Ver plan», «Editar perfil».
 * - `tonal`: gris neutro, «Reseñar», «Cambiar foto», «Reintentar».
 * - `dangerOutline`: «Cancelar» una reserva, «Cerrar sesión».
 * - `danger`: el relleno rojo que confirma algo que no se deshace («Sí, cancelar»).
 * - `text`: como un enlace (tinta y subrayado), «Ya tengo cuenta — entrar», «Seguir explorando», el orden de una lista.
 * - `mutedText`: de texto pero apagado (`muted`), para la salida secundaria («Cerrar sesión» del
 *   consentimiento).
 * - `dangerText`: de texto en rojo, la entrada discreta a algo destructivo («Eliminar cuenta» del Perfil).
 */
export type ButtonVariant = 'primary' | 'outline' | 'tonal' | 'dangerOutline' | 'danger' | 'text' | 'mutedText' | 'dangerText';

/** `large` 56 (CTA y barras), `medium` 54 (pares de botones de hojas y barras), `small` 40 (en tarjetas). */
export type ButtonSize = 'large' | 'medium' | 'small';

interface SizeSpec {
  height: number;
  paddingHorizontal: number;
  type: TypeStyle;
  iconSize: number;
}

const extraBold = (fontSize: number): TypeStyle => ({ fontSize, fontFamily: manropeFamily('800'), letterSpacing: 0 });

/** Medidas de los mockups: 56/17, 54/16 y 40/14, todos 800. */
const sizes: Record<ButtonSize, SizeSpec> = {
  large: { height: 56, paddingHorizontal: 24, type: TypeScale.subtitle, iconSize: 18 },
  medium: { height: 54, paddingHorizontal: 20, type: extraBold(16), iconSize: 18 },
  small: { height: 40, paddingHorizontal: 14, type: extraBold(14), iconSize: 16 },
};

/** El de texto no tiene caja: 46 (la mediana de los mockups, 44–48) con 15/700; el chico, 36 con 14/800. */
const textLink: SizeSpec = { height: 46, paddingHorizontal: 12, type: TypeScale.label, iconSize: 18 };
const textSizes: Record<ButtonSize, SizeSpec> = {
  large: textLink,
  medium: textLink,
  small: { height: 36, paddingHorizontal: 12, type: extraBold(14), iconSize: 16 },
};

interface Colors {
  background: string;
  content: string;
  border?: string;
}

function colorsOf(variant: ButtonVariant, p: Palette, pressed: boolean): Colors {
  switch (variant) {
    case 'primary':
      return { background: pressed ? p.brandPressed : p.brand, content: p.onBrand };
    case 'outline':
      return { background: p.surface, content: p.ink, border: p.outline };
    case 'tonal':
      return { background: p.tonal, content: p.ink };
    case 'dangerOutline':
      return { background: p.surface, content: p.danger, border: p.dangerBorder };
    case 'danger':
      // La paleta no tiene `onDanger`: blanco sobre el rojo en claro (el mockup) y el fondo oscuro
      // sobre el rojo claro del modo oscuro; los dos pasan 4,5:1.
      return { background: p.danger, content: p.surface };
    case 'text':
      return { background: 'transparent', content: p.ink };
    case 'mutedText':
      return { background: 'transparent', content: p.muted };
    case 'dangerText':
      return { background: 'transparent', content: p.danger };
  }
}

const isTextVariant = (variant: ButtonVariant) => variant === 'text' || variant === 'mutedText' || variant === 'dangerText';

/** Borde de los contorneados (1,5 px en todos los mockups). */
const OUTLINE_WIDTH = 1.5;
/** El mockup solo define el CTA presionado; los demás se funden un poco (sirve también con reduce motion). */
const PRESSED_OPACITY = 0.8;
/** Atenuado de lo que no se puede usar (el mismo .5 de la fecha «Agotado» del mockup). */
const DISABLED_OPACITY = 0.5;

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  disabled?: boolean;
  /** Muestra el progreso en lugar del texto (sin cambiar el ancho) y no deja tocarlo. */
  loading?: boolean;
  /** Por defecto, el texto. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Botón Niebla. Presionado: el CTA pasa a `brandPressed` y todos se achican a .98 en 140 ms
 * (`PressableScale` del CTA; sin escala con reduce motion).
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'large',
  icon,
  disabled = false,
  loading = false,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const [pressed, setPressed] = useState(false);
  const spec = isTextVariant(variant) ? textSizes[size] : sizes[size];
  const colors = colorsOf(variant, theme.palette, pressed);
  const blocked = disabled || loading;
  const slop = touchSlop(spec.height);
  const opacity = disabled ? DISABLED_OPACITY : pressed && variant !== 'primary' ? PRESSED_OPACITY : 1;
  const hidden = loading ? { opacity: 0 } : null;
  return (
    <PressableScale
      scale="cta"
      testID={testID}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={blocked}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ busy: loading }}
      hitSlop={slop > 0 ? { top: slop, bottom: slop } : undefined}
      style={[
        styles.button,
        {
          minHeight: spec.height,
          borderRadius: pillRadius(spec.height),
          paddingHorizontal: spec.paddingHorizontal,
          backgroundColor: colors.background,
          opacity,
        },
        colors.border ? { borderWidth: OUTLINE_WIDTH, borderColor: colors.border } : null,
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={spec.iconSize} color={colors.content} style={hidden} /> : null}
      <Text height={null} style={[spec.type, styles.label, { color: colors.content }, variant === 'text' ? linkStyle(theme.palette) : null, hidden]}>
        {label}
      </Text>
      {loading ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.centered]}>
          <ActivityIndicator testID="button-spinner" size="small" color={colors.content} />
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { textAlign: 'center', flexShrink: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
});
