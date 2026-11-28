import { darkPalette, defaultTextColor, lightPalette, pageBackground, type Palette } from './colors';
import { darkShadows, lightShadows, type ShadowTokens } from './shadows';

export type Brightness = 'light' | 'dark';

/** Tokens de un modo efectivo: lo que devuelve `useTheme()`. */
export interface Theme {
  brightness: Brightness;
  /** Paleta «Niebla» del modo (S2): la fuente de todo color. */
  palette: Palette;
  /** Sombras de los elementos flotantes (en oscuro, sombra + borde). */
  shadows: ShadowTokens;
  /** Fondo de las pantallas y de las escenas del navegador (`palette.background`). */
  pageBackground: string;
  /** Color de todo texto sin color propio (`palette.ink`). */
  textColor: string;
}

function buildTheme(brightness: Brightness): Theme {
  const isLight = brightness === 'light';
  return {
    brightness,
    palette: isLight ? lightPalette : darkPalette,
    shadows: isLight ? lightShadows : darkShadows,
    pageBackground: isLight ? pageBackground.light : pageBackground.dark,
    textColor: isLight ? defaultTextColor.light : defaultTextColor.dark,
  };
}

export const lightTheme: Theme = buildTheme('light');
export const darkTheme: Theme = buildTheme('dark');

export function themeFor(brightness: Brightness): Theme {
  return brightness === 'dark' ? darkTheme : lightTheme;
}
