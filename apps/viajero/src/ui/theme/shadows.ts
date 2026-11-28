import type { ViewStyle } from 'react-native';

import { darkPalette, lightPalette, withAlpha } from './colors';

/**
 * Sombras Niebla (S2): solo en elementos flotantes (barra de pestañas, hojas, menús, thumb del
 * segmentado, barras inferiores). Son `boxShadow` de RN 0.88 y se esparcen en `style`. En oscuro
 * una sombra no se distingue del fondo: va una negra más el borde de 1 px (`border`).
 */
export interface ShadowTokens {
  /** Tarjetas y fotos que flotan (login, hojas). */
  floating: ViewStyle;
  /** Barra de pestañas flotante. */
  tabBar: ViewStyle;
  /** Thumb del segmentado. */
  thumb: ViewStyle;
  /** Menú desplegable. */
  menu: ViewStyle;
  /** Barra inferior: sombra hacia arriba (la barra ya trae su borde superior). */
  barUp: ViewStyle;
  /** Halo de foco de los campos (3 px de la marca al 16 %). */
  focusRing: ViewStyle;
}

const ink = (alpha: number) => `rgba(16, 38, 29, ${alpha})`;

export const lightShadows: ShadowTokens = {
  floating: { boxShadow: `0 1px 2px ${ink(0.06)}, 0 8px 24px ${ink(0.09)}, 0 24px 48px ${ink(0.09)}` },
  tabBar: { boxShadow: `0 1px 2px ${ink(0.06)}, 0 8px 24px ${ink(0.12)}, 0 20px 40px ${ink(0.1)}` },
  thumb: { boxShadow: `0 1px 2px ${ink(0.08)}, 0 4px 10px ${ink(0.08)}` },
  menu: { boxShadow: `0 1px 2px ${ink(0.08)}, 0 12px 32px ${ink(0.16)}` },
  barUp: { boxShadow: `0 -8px 24px ${ink(0.06)}` },
  focusRing: { boxShadow: `0 0 0 3px ${withAlpha(lightPalette.brand, 0.16)}` },
};

const liftedDark: ViewStyle = {
  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.35)',
  borderWidth: 1,
  borderColor: darkPalette.border,
};

export const darkShadows: ShadowTokens = {
  floating: liftedDark,
  tabBar: liftedDark,
  thumb: liftedDark,
  menu: liftedDark,
  barUp: { boxShadow: '0 -8px 24px rgba(0, 0, 0, 0.35)' },
  focusRing: { boxShadow: `0 0 0 3px ${withAlpha(darkPalette.brand, 0.16)}` },
};
