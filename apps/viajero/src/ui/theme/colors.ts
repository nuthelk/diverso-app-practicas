/**
 * Colores del sistema de diseño: base neutra y un solo acento verde. De día el fondo es blanco y de
 * noche, negro; los grises, los textos, los bordes y las sombras no llevan tinte. Los valores son los
 * del panel (`apps/panel/src/app.css`, `:root` y `.dark`), para que la app y el panel sean la misma
 * marca. Las medidas, la tipografía y el movimiento siguen siendo los de «Niebla»
 * (`odd/tasks/rediseno-niebla.md`); solo cambió el color.
 *
 * El verde (`brand`, `mint` y los suyos) va SOLO en:
 *  1. la acción principal de la pantalla (`Button` primario);
 *  2. un estado positivo: «Confirmada», agencia verificada, el check de éxito;
 *  3. una sección teñida (`mint`) por pantalla, como mucho;
 * y en el colibrí, que es la marca. Enlaces, íconos, estrellas, chips, pestañas, selección, foco y
 * cargas van en `ink` o en un neutro.
 *
 * Es la fuente de verdad de todo color (`theme.palette`).
 */

/** Paleta de un modo. */
export interface Palette {
  /** Fondo de pantalla. */
  background: string;
  /** Tarjetas, barras inferiores y hojas. En claro es blanca como el fondo: la recorta su `border`. */
  surface: string;
  /** Relleno de los campos y de lo que va hundido en una tarjeta; fila presionada; opción elegida. */
  field: string;
  /** Botón ícono redondo, pista del segmentado, píldora neutra, plan sin foto. */
  tonal: string;
  /** Borde de 1 px de las tarjetas. */
  border: string;
  /** Borde de los chips y de los pasos −/+. Decorativo: < 3:1. */
  borderStrong: string;
  /** Botón contorneado («Limpiar», «Mantener», «Ver plan»). Decorativo: < 3:1. */
  outline: string;
  /** Separadores internos. */
  divider: string;
  /** Texto principal, íconos, enlaces, estrellas y foco; fondo del chip activo. */
  ink: string;
  /** Texto secundario: lo que acompaña sobre `tonal` o `mint`. */
  inkSecondary: string;
  /** Párrafos. */
  body: string;
  /** Metadatos, etiquetas de campo, ícono inactivo. */
  muted: string;
  /** Acento: CTA, agencia verificada, check de éxito y el colibrí. */
  brand: string;
  onBrand: string;
  /** CTA presionado. */
  brandPressed: string;
  /** Estado «Confirmada» y la sección teñida de la pantalla. */
  mint: string;
  onMint: string;
  /** Borde de la sección teñida y de lo que lleva adentro. */
  mintBorder: string;
  /** «Últimos N cupos». */
  warning: string;
  onWarning: string;
  /** «Cancelar», «Cerrar sesión». */
  danger: string;
  dangerBorder: string;
  /** Estado «Cancelada». */
  dangerContainer: string;
  onDangerContainer: string;
  /** Lo elegido (fecha, casilla, paso +), snackbar, avatar de agencia y tarjeta del código de reserva. */
  inverse: string;
  onInverse: string;
  onInverseMuted: string;
  /** Píldora de la pestaña activa. */
  activeTab: string;
  /** Thumb del segmentado: en oscuro es más claro que su pista. */
  thumb: string;
  /** Asa de las hojas. */
  handle: string;
  /** Estrella apagada. */
  starOff: string;
  /** Borde de buscador, campos contorneados, casillas y radios sin marcar (≥ 3:1: es lo único que los dibuja). */
  checkboxBorder: string;
  /** Velo de las hojas. */
  scrim: string;
  /** Insignias sobre foto («Verificada RNT», código). */
  photoBadge: string;
  /** Botones sobre foto (volver, comparar). */
  glassButton: string;
}

export const lightPalette: Palette = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  field: '#F4F4F1',
  tonal: '#EFEFEB',
  border: '#E7E7E3',
  borderStrong: '#D6D6D1',
  outline: '#B9B9B3',
  divider: '#EFEFEB',
  ink: '#121212',
  inkSecondary: '#53534E',
  body: '#53534E',
  muted: '#696963',
  brand: '#1C7A4A',
  onBrand: '#FFFFFF',
  brandPressed: '#15613A',
  mint: '#E5F2EA',
  onMint: '#1C6B42',
  mintBorder: '#CBE4D6',
  warning: '#FBEFD6',
  onWarning: '#7A4A00',
  danger: '#B42318',
  dangerBorder: '#F0C9C3',
  dangerContainer: '#FCEBE8',
  onDangerContainer: '#B42318',
  inverse: '#121212',
  onInverse: '#FFFFFF',
  onInverseMuted: '#A9A9A3',
  activeTab: '#EFEFEB',
  thumb: '#FFFFFF',
  handle: '#D6D6D1',
  starOff: '#D6D6D1',
  checkboxBorder: '#8B8B85',
  scrim: 'rgba(0, 0, 0, 0.45)',
  photoBadge: 'rgba(18, 18, 18, 0.72)',
  glassButton: 'rgba(255, 255, 255, 0.94)',
};

export const darkPalette: Palette = {
  background: '#0B0B0B',
  surface: '#141414',
  field: '#1F1F1F',
  tonal: '#1F1F1F',
  border: '#242424',
  borderStrong: '#333333',
  outline: '#4A4A46',
  divider: '#242424',
  ink: '#F2F2EF',
  inkSecondary: '#B3B3AD',
  body: '#B3B3AD',
  muted: '#8F8F89',
  brand: '#4CC38A',
  onBrand: '#06120B',
  brandPressed: '#3DAA76',
  mint: '#122A1D',
  onMint: '#7ED3A6',
  mintBorder: '#1F4631',
  warning: '#2A2010',
  onWarning: '#EFC27A',
  danger: '#F28B7D',
  dangerBorder: '#5A2A23',
  dangerContainer: '#2E1512',
  onDangerContainer: '#F28B7D',
  inverse: '#F2F2EF',
  onInverse: '#0E0E0E',
  onInverseMuted: '#53534E',
  activeTab: '#2A2A2A',
  thumb: '#333333',
  handle: '#333333',
  starOff: '#333333',
  checkboxBorder: '#6E6E69',
  scrim: 'rgba(0, 0, 0, 0.6)',
  photoBadge: 'rgba(18, 18, 18, 0.72)',
  glassButton: 'rgba(20, 20, 20, 0.92)',
};

const HEX = /^#([0-9a-f]{6})$/i;

/** Luminancia relativa de WCAG 2.x de un `#RRGGBB`. */
function relativeLuminance(hex: string): number {
  const match = HEX.exec(hex);
  if (!match) throw new Error(`contrastRatio necesita colores opacos #RRGGBB y recibió «${hex}».`);
  const n = parseInt(match[1], 16);
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/**
 * Contraste WCAG 2.x entre dos colores opacos (de 1 a 21; no importa el orden). Un color con
 * transparencia depende de lo que tenga debajo: se rechaza en vez de dar un número engañoso.
 */
export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** El fondo de página. En claro coincide con `surface`: a las tarjetas las recorta su borde. */
export const pageBackground = { light: lightPalette.background, dark: darkPalette.background } as const;

/** Color de TODO texto sin color explícito. */
export const defaultTextColor = { light: lightPalette.ink, dark: darkPalette.ink } as const;

/**
 * Enlace de texto («Ver todos», «Cambiar», los documentos legales): tinta y subrayado. Sin el verde,
 * el subrayado es lo único que dice que se toca, así que va del color del texto (sin
 * `textDecorationColor`): en Android uno gris sale tan fino y pálido que no se ve.
 */
export function linkStyle(palette: Palette) {
  return { color: palette.ink, textDecorationLine: 'underline' } as const;
}

/** Color `rgba` con opacidad [alpha] para un hex `#RRGGBB`. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
