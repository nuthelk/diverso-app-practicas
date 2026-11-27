/**
 * Colores del sistema de diseño.
 *
 * - `Palette` es la paleta «Niebla» del rediseño (S2 de `odd/tasks/rediseno-niebla.md`): el claro
 *   son los literales de los mockups (`odd/diseno/niebla/`), el oscuro el derivado de la tabla del
 *   plan. Es la fuente de verdad de todo color nuevo (`theme.palette`).
 * - `ColorScheme` es la capa Material de la app anterior. Ya no son los literales de Flutter: se
 *   DERIVA de la paleta (`materialSchemeFrom`, D-k) para que las pantallas aún no migradas compilen
 *   y se vean con los colores nuevos. T20 la borra.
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

/** Roles Material de la app anterior (los consumen las pantallas aún no migradas). */
export interface ColorScheme {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  surface: string;
  onSurface: string;
  onSurfaceVariant: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  surfaceDim: string;
  surfaceBright: string;
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  onInverseSurface: string;
  inversePrimary: string;
  shadow: string;
  scrim: string;
  surfaceTint: string;
}

/**
 * La capa Material de las pantallas viejas, derivada de la paleta (D-k). Niebla tiene un solo
 * acento, así que `tertiary` (íconos de confianza) repite la marca; los contenedores de superficie
 * siguen el orden de M3 (blanco → `tonal` → `borderStrong`). `inverse` es la paleta del otro modo
 * (para `inversePrimary`, que va sobre `inverseSurface`).
 */
export function materialSchemeFrom(palette: Palette, inverse: Palette): ColorScheme {
  const p = palette;
  return {
    primary: p.brand,
    onPrimary: p.onBrand,
    primaryContainer: p.mint,
    onPrimaryContainer: p.onMint,
    secondary: p.inkSecondary,
    onSecondary: p.surface,
    secondaryContainer: p.tonal,
    onSecondaryContainer: p.inkSecondary,
    tertiary: p.brand,
    onTertiary: p.onBrand,
    tertiaryContainer: p.mint,
    onTertiaryContainer: p.onMint,
    error: p.danger,
    onError: p.surface,
    errorContainer: p.dangerContainer,
    onErrorContainer: p.onDangerContainer,
    surface: p.surface,
    onSurface: p.ink,
    onSurfaceVariant: p.muted,
    surfaceContainerLowest: p.surface,
    surfaceContainerLow: p.surface,
    surfaceContainer: p.surface,
    surfaceContainerHigh: p.tonal,
    surfaceContainerHighest: p.borderStrong,
    surfaceDim: p.background,
    surfaceBright: p.surface,
    // Las pantallas viejas usan `outline` también para TEXTO («Precio final…», el «—» del
    // comparador): va `muted`, legible, y no el `outline` decorativo de la paleta (1,7:1).
    outline: p.muted,
    outlineVariant: p.border,
    inverseSurface: p.inverse,
    onInverseSurface: p.onInverse,
    inversePrimary: inverse.brand,
    shadow: '#000000',
    scrim: '#000000',
    surfaceTint: p.brand,
  };
}

export const lightColorScheme: ColorScheme = materialSchemeFrom(lightPalette, darkPalette);
export const darkColorScheme: ColorScheme = materialSchemeFrom(darkPalette, lightPalette);

/** `scaffoldBackgroundColor`: el fondo de página, que NO es `surface` (las tarjetas son blancas). */
export const pageBackground = { light: lightPalette.background, dark: darkPalette.background } as const;

/** Color de TODO texto sin color explícito. */
export const defaultTextColor = { light: lightPalette.ink, dark: darkPalette.ink } as const;

/** Colores que no están en el ColorScheme (`ThemeExtension` `DiversoColors`). */
export interface DiversoColorsTokens {
  /** Estrellas de calificación. */
  gold: string;
  /** Píldoras de estado de la reserva (texto blanco encima). */
  statusConfirmed: string;
  statusPending: string;
  statusCancelled: string;
  /** «Realizada» y «Completada». */
  statusClosed: string;
  /** Aviso «¡Últimos N!». */
  fewSpots: string;
  /** Fondo del sello «Verificada RNT» sobre foto. */
  sealOverPhoto: string;
  /** Controles pequeños sobre foto (código de reserva, quitar de la comparación). */
  controlOverPhoto: string;
  /** Sombra de las insignias que flotan sobre la foto. */
  badgeShadow: string;
}

const diversoLight: DiversoColorsTokens = {
  gold: '#E8A33D',
  statusConfirmed: '#1B7A4B',
  statusPending: '#B25E09',
  statusCancelled: '#B3261E',
  statusClosed: '#4A5C6E',
  fewSpots: '#EF6C00',
  sealOverPhoto: 'rgba(0, 0, 0, 0.66)',
  controlOverPhoto: 'rgba(0, 0, 0, 0.62)',
  badgeShadow: 'rgba(0, 0, 0, 0.25)',
};

export const DiversoColors = {
  light: diversoLight,
  /** Hoy iguales a `light` (como en Flutter). */
  dark: diversoLight,
  /** Círculo de iniciales de las agencias (todos con contraste con blanco). El orden importa. */
  agencyPalette: [
    '#0E6E4F', // verde selva
    '#2D4A73', // azul pizarra
    '#7A4A21', // tierra
    '#6B3A5B', // ciruela
    '#1F6F7A', // lago
    '#8A4B14', // cobre
    '#4A6A2A', // musgo
    '#4F4A8A', // añil
  ] as readonly string[],
} as const;

/** `color.withValues(alpha: a)` de Flutter para un hex `#RRGGBB`. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
