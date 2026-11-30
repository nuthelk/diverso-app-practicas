/** Breakpoint, radios Niebla y área táctil. */

export const AppTheme = {
  /** Único breakpoint: ancho > 640 → grid/columnas. */
  bpCompact: 640,
} as const;

/**
 * Radios Niebla (S2). Los de la misma medida van por separado para que cada sitio diga qué es.
 * Las píldoras no tienen token: `pillRadius(alto)`.
 */
export const Radii = {
  /** Tarjetas grandes. */
  card: 28,
  /** Hojas inferiores (esquinas de arriba). */
  sheet: 28,
  /** Tarjetas de lista. */
  listCard: 26,
  /** Barras inferiores (solo esquinas de arriba). */
  bar: 24,
  /** Tarjeta compacta de plan. */
  compactCard: 24,
  /** Tarjetas internas. */
  innerCard: 22,
  /** Fotos de carril. */
  railPhoto: 22,
  /** Fotos dentro de una tarjeta. */
  photo: 20,
  /** Campos de formulario. */
  field: 18,
  snackbar: 16,
  /** Insignias. */
  badge: 14,
  /** Chips de «Incluye». */
  includeChip: 12,
  /** Casilla de verificación. */
  checkbox: 7,
} as const;

/** Radio de una píldora: la mitad de su alto. */
export function pillRadius(height: number): number {
  return height / 2;
}

/** Área táctil mínima de un control (WCAG 2.5.5, guías de iOS y Android): 44 × 44. */
export const MIN_TOUCH_TARGET = 44;

/**
 * Cuánto agrandar por lado (`hitSlop`) un control de [size] px para llegar a 44 sin cambiar su
 * dibujo ni el de lo que lo rodea (los pasos −/+ de 40, los chips de 38, la casilla de 22).
 */
export function touchSlop(size: number): number {
  return Math.max(0, (MIN_TOUCH_TARGET - size) / 2);
}
