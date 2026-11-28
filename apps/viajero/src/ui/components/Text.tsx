import { createContext, useContext } from 'react';
import { StyleSheet, Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { BASE_TEXT_STYLE, resolveTextStyle, useTheme, type BaseTextStyle } from '@/ui/theme';

/** Estilo que un `Text` deja heredar a los de adentro (como un `TextSpan` de Flutter). */
const StyleContext = createContext<BaseTextStyle | null>(null);

export interface TextProps extends RNTextProps {
  /**
   * `TextStyle.height` de Flutter: multiplicador del tamaño. `null` = altura natural de la
   * fuente. Sin definir: la heredada (1.43 de `BASE_TEXT_STYLE`).
   */
  height?: number | null;
}

/**
 * Texto base de la app (gotcha 1). Aplica lo que Flutter hereda a TODO texto: color `ink` del tema,
 * Manrope 14 (el peso elige el archivo, ver `resolveTextStyle`), lineHeight ×1.43 y letterSpacing
 * 0.25; un tamaño propio sigue heredando la altura y el interletraje. Un `Text` anidado hereda del
 * padre, como un TextSpan.
 */
export function Text({ height, style, children, ...rest }: TextProps) {
  const theme = useTheme();
  const inherited = useContext(StyleContext);
  const base: BaseTextStyle = inherited ?? { ...BASE_TEXT_STYLE, color: theme.textColor };
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const resolved = resolveTextStyle({ base, style: flat, height });
  const forChildren: BaseTextStyle = {
    fontSize: resolved.fontSize,
    fontWeight: flat.fontWeight ?? base.fontWeight,
    height: height !== undefined ? height : base.height,
    letterSpacing: resolved.letterSpacing ?? base.letterSpacing,
    color: (resolved.color as string | undefined) ?? base.color,
    fontFamily: flat.fontFamily ?? base.fontFamily,
  };
  return (
    <RNText {...rest} style={resolved}>
      <StyleContext.Provider value={forChildren}>{children}</StyleContext.Provider>
    </RNText>
  );
}
