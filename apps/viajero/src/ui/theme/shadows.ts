import type { ViewStyle } from 'react-native';

import { darkPalette, lightPalette, withAlpha } from './colors';

/**
 * Sombras y elevaciones (§3.8). Casi todo es plano (elevación 0).
 *
 * Conversión de `BoxShadow.blurRadius` de Flutter a CSS/`boxShadow` de RN: Flutter usa
 * sigma = blur × 0.57735 + 0.5 y CSS sigma = blur / 2, así que el blur CSS equivalente es
 * 2 × sigma (blur 6 de Flutter ≈ 8 en CSS). Se deja el valor convertido para que se vea igual.
 */
export function cssBlurFromFlutter(blurRadius: number): number {
  return Math.round(2 * (blurRadius * 0.57735 + 0.5) * 100) / 100;
}

export const Shadows = {
  /**
   * Insignias sobre foto (`BookingStatusPill`, `DateBadge`):
   * `BoxShadow(color: rgba(0,0,0,.25), blurRadius: 6, offset: (0, 2))`.
   */
  badge: {
    boxShadow: `0px 2px ${cssBlurFromFlutter(6)}px rgba(0, 0, 0, 0.25)`,
  } satisfies ViewStyle,
  /**
   * Bandeja de comparar: `Material(elevation: 8, shadowColor: negro 35 %)`. En Android la
   * elevación nativa usa el mismo algoritmo que Flutter (sombra de Skia); en iOS/web se aproxima
   * con `boxShadow`.
   */
  tray: {
    elevation: 8,
    shadowColor: 'rgba(0, 0, 0, 0.35)',
    boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.35)',
  } satisfies ViewStyle,
  /** `AppBar.scrolledUnderElevation: 0.5` (casi imperceptible). */
  scrolledAppBar: {
    elevation: 0.5,
    boxShadow: '0px 0.5px 1px rgba(0, 0, 0, 0.2)',
  } satisfies ViewStyle,
} as const;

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
