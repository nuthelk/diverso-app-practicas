import type { ViewStyle } from 'react-native';

import { darkPalette, lightPalette, withAlpha } from './colors';

/**
 * Sombras: solo en elementos flotantes (barra de pestañas, hojas, menús, thumb del segmentado, barras
 * inferiores). Son `boxShadow` de RN 0.88 y se esparcen en `style`. Lo que flota sobre la página lleva
 * además su borde de 1 px: en claro es blanco sobre blanco y en oscuro la sombra casi no se ve. Quien ya
 * trae su borde toma solo `boxShadow`.
 */
export interface ShadowTokens {
  /** Tarjetas y fotos que flotan (login, hojas). */
  floating: ViewStyle;
  /** Barra de pestañas flotante. */
  tabBar: ViewStyle;
  /** Thumb del segmentado (sin borde: ya contrasta con su pista). */
  thumb: ViewStyle;
  /** Menú desplegable. */
  menu: ViewStyle;
  /** Barra inferior: sombra hacia arriba (la barra ya trae su borde superior). */
  barUp: ViewStyle;
  /** Halo de foco de los campos (3 px de la tinta, suave). */
  focusRing: ViewStyle;
}

/** La tinta de `lightPalette.ink`, translúcida. */
const ink = (alpha: number) => withAlpha(lightPalette.ink, alpha);

const lightBorder: ViewStyle = { borderWidth: 1, borderColor: lightPalette.border };

export const lightShadows: ShadowTokens = {
  floating: { boxShadow: `0 1px 2px ${ink(0.05)}, 0 8px 24px ${ink(0.07)}, 0 24px 48px ${ink(0.08)}`, ...lightBorder },
  tabBar: { boxShadow: `0 1px 2px ${ink(0.06)}, 0 8px 24px ${ink(0.12)}, 0 20px 40px ${ink(0.1)}`, ...lightBorder },
  thumb: { boxShadow: `0 1px 2px ${ink(0.08)}, 0 4px 10px ${ink(0.08)}` },
  menu: { boxShadow: `0 1px 2px ${ink(0.08)}, 0 12px 32px ${ink(0.16)}`, ...lightBorder },
  barUp: { boxShadow: `0 -8px 24px ${ink(0.06)}` },
  focusRing: { boxShadow: `0 0 0 3px ${ink(0.12)}` },
};

/** La barra y los menús pasan por encima de tarjetas: su borde es el fuerte, que se ve sobre `surface`. */
const darkOverCards: ViewStyle = {
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.6)',
  borderWidth: 1,
  borderColor: darkPalette.borderStrong,
};

export const darkShadows: ShadowTokens = {
  floating: { boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)', borderWidth: 1, borderColor: darkPalette.border },
  tabBar: darkOverCards,
  thumb: { boxShadow: '0 1px 2px rgba(0, 0, 0, 0.4)' },
  menu: darkOverCards,
  barUp: { boxShadow: '0 -8px 24px rgba(0, 0, 0, 0.35)' },
  focusRing: { boxShadow: `0 0 0 3px ${withAlpha(darkPalette.ink, 0.16)}` },
};
