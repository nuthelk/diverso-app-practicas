/**
 * Colores del sistema de diseño: la paleta «Niebla» del rediseño (S2 de `odd/tasks/rediseno-niebla.md`).
 * El claro son los literales de los mockups (`odd/diseno/niebla/`), el oscuro el derivado de la tabla
 * del plan. Es la fuente de verdad de todo color (`theme.palette`). La capa Material derivada que
 * usaban las pantallas viejas (`colorScheme`, D-k) se borró en T20.
 */

/** Paleta «Niebla» de un modo. Cada token tiene su uso en la tabla S2 del plan. */
export interface Palette {
  /** Fondo de pantalla; relleno de campos dentro de tarjetas blancas. */
  background: string;
  /** Tarjetas, barras inferiores y hojas. */
  surface: string;
  /** Botón ícono redondo, pista del segmentado, tarjeta de política. */
  tonal: string;
  /** Borde de 1 px de las tarjetas. */
  border: string;
  /** Borde del buscador, de los chips y de los pasos −/+. */
  borderStrong: string;
  /** Botón contorneado («Limpiar», «Mantener», «Ver plan»). Decorativo: < 3:1. */
  outline: string;
  /** Separadores internos. */
  divider: string;
  /** Texto principal; fondo del chip activo. */
  ink: string;
  /** Texto sobre `tonal`. */
  inkSecondary: string;
  /** Párrafos. */
  body: string;
  /** Metadatos, etiquetas de campo, ícono inactivo. */
  muted: string;
  /** CTA, acentos y enlaces. */
  brand: string;
  onBrand: string;
  /** CTA presionado. */
  brandPressed: string;
  /** Píldora activa, estado «Confirmada», íconos de confianza. */
  mint: string;
  onMint: string;
  /** Opción elegida (fecha, columna «Mejor precio»). */
  selectedTint: string;
  /** «Últimos N cupos». */
  warning: string;
  onWarning: string;
  /** «Cancelar», «Cerrar sesión». */
  danger: string;
  dangerBorder: string;
  /** Estado «Cancelada». */
  dangerContainer: string;
  onDangerContainer: string;
  /** Snackbar y tarjeta del código de reserva. */
  inverse: string;
  onInverse: string;
  onInverseMuted: string;
  /** Asa de las hojas. */
  handle: string;
  /** Estrella apagada. */
  starOff: string;
  /** Casilla sin marcar (≥ 3:1: es lo único que la dibuja). */
  checkboxBorder: string;
  /** Velo de las hojas. */
  scrim: string;
  /** Insignias sobre foto («Verificada RNT», código). */
  photoBadge: string;
  /** Botones sobre foto (volver, comparar). */
  glassButton: string;
}

export const lightPalette: Palette = {
  background: '#F2F5F2',
  surface: '#FFFFFF',
  tonal: '#E3EAE5',
  border: '#DDE5DF',
  borderStrong: '#D5E0D9',
  outline: '#B9C9BF',
  divider: '#E8EEEA',
  ink: '#10261D',
  inkSecondary: '#2C4037',
  body: '#3E5048',
  muted: '#4F5F57',
  brand: '#0E6E4F',
  onBrand: '#FFFFFF',
  brandPressed: '#0A5039',
  mint: '#CFEBDD',
  onMint: '#0A4A37',
  selectedTint: '#EEF7F2',
  warning: '#FDEBC8',
  onWarning: '#7A4A00',
  danger: '#B3261E',
  dangerBorder: '#F1C9C4',
  dangerContainer: '#FBE3E0',
  onDangerContainer: '#8C1D18',
  inverse: '#10261D',
  onInverse: '#FFFFFF',
  onInverseMuted: '#B7CFC3',
  handle: '#CBD5CF',
  starOff: '#CBD5CF',
  // El mockup usa #8A9A92: 2,95:1 sobre blanco y 2,69:1 sobre `background`, por debajo del 3:1 que
  // pide WCAG 1.4.11 para el borde de una casilla. Se oscurece lo mínimo (−9 por canal).
  checkboxBorder: '#819189',
  scrim: 'rgba(16, 38, 29, 0.45)',
  photoBadge: 'rgba(16, 38, 29, 0.72)',
  glassButton: 'rgba(255, 255, 255, 0.94)',
};

export const darkPalette: Palette = {
  background: '#0E1613',
  surface: '#16211C',
  tonal: '#22312A',
  border: '#273630',
  borderStrong: '#2F4038',
  outline: '#4A5E55',
  divider: '#22302A',
  ink: '#E7EFEA',
  inkSecondary: '#CBD8D1',
  body: '#B9C8C0',
  muted: '#9DAFA6',
  brand: '#5CC79E',
  onBrand: '#05261B',
  brandPressed: '#47B088',
  mint: '#1E4536',
  onMint: '#BDE9D3',
  selectedTint: '#18332A',
  warning: '#3D2F10',
  onWarning: '#F3D08A',
  danger: '#FFB4AB',
  dangerBorder: '#6B2A24',
  dangerContainer: '#4A1D19',
  onDangerContainer: '#FFDAD6',
  inverse: '#E7EFEA',
  onInverse: '#10261D',
  onInverseMuted: '#3E5048',
  handle: '#3A4B43',
  starOff: '#3A4B43',
  checkboxBorder: '#6F827A',
  scrim: 'rgba(0, 0, 0, 0.6)',
  photoBadge: 'rgba(16, 38, 29, 0.72)',
  glassButton: 'rgba(22, 33, 28, 0.92)',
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

/** `scaffoldBackgroundColor`: el fondo de página, que NO es `surface` (las tarjetas son blancas). */
export const pageBackground = { light: lightPalette.background, dark: darkPalette.background } as const;

/** Color de TODO texto sin color explícito. */
export const defaultTextColor = { light: lightPalette.ink, dark: darkPalette.ink } as const;

/**
 * Círculo de iniciales de las agencias sin logo (`agencyColor`; todos con contraste con blanco). El
 * orden importa: el hash de la agencia elige el índice.
 */
export const agencyPalette: readonly string[] = [
  '#0E6E4F', // verde selva
  '#2D4A73', // azul pizarra
  '#7A4A21', // tierra
  '#6B3A5B', // ciruela
  '#1F6F7A', // lago
  '#8A4B14', // cobre
  '#4A6A2A', // musgo
  '#4F4A8A', // añil
];

/** `color.withValues(alpha: a)` de Flutter para un hex `#RRGGBB`. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
