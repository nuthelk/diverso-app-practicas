/** Marca, breakpoint, espaciados y radios (`app_theme.dart`, `app_insets.dart`, `app_radii.dart`). */

export const AppTheme = {
  /** «Verde selva»: semilla de la app viajero. */
  seedTraveler: '#0E6E4F',
  /** «Azul pizarra»: semilla del panel (no se usa en viajero). */
  seedPanel: '#2D4A73',
  /** Único breakpoint: ancho > 640 → grid/columnas. */
  bpCompact: 640,
} as const;

/**
 * `AppInsets` como estilos de padding de RN (se esparcen en `style`). Los `EdgeInsets.fromLTRB`
 * quedan con sus cuatro lados para no depender del orden de precedencia de RN.
 */
export const AppInsets = {
  /** Lista de una pestaña: aire a los lados y abajo, poco arriba. */
  list: { paddingLeft: 20, paddingTop: 4, paddingRight: 20, paddingBottom: 24 },
  /** Catálogo, bajo el buscador. */
  roomyList: { paddingLeft: 20, paddingTop: 8, paddingRight: 20, paddingBottom: 24 },
  /** Separación entre las tarjetas de una lista. */
  betweenCards: { paddingBottom: 14 },
  /** Avisos y tarjetas pequeñas. */
  card: { padding: 14 },
  /** Tarjetas de contenido. */
  wideCard: { padding: 16 },
  /** Detalle del viaje, itinerario. */
  largeCard: { padding: 18 },
  /** Contenido de una pantalla de detalle. */
  content: { padding: 20 },
  /** Pantallas de un solo formulario o mensaje. */
  screen: { padding: 24 },
} as const;

/** `AppRadii`. Sueltos en widgets: chip de código 8, logo 20, ícono de consentimiento 18, tabla 16. */
export const AppRadii = {
  /** Campos, listas y avisos pequeños. */
  field: 14,
  /** Controles pequeños, miniaturas. */
  control: 12,
  card: 20,
  /** Diálogos. */
  sheet: 28,
  pill: 999,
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
  /** CTA de 56 px. */
  cta: 28,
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
