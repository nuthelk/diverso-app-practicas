import type { TextStyle } from 'react-native';

/**
 * Tipografía. Niebla usa Manrope 400–800 en TODAS las plataformas (D-d; la app anterior usaba otra
 * fuente en Android y web y la del sistema en iOS). Cada peso es su propio archivo y su propia familia
 * (`Manrope_800ExtraBold`, cargada con expo-font en `fonts.ts`): Android no elige archivo por
 * `fontWeight`, y en web un `fontWeight` sobre un archivo de un solo peso sintetiza negritas. Por
 * eso el peso SIEMPRE se resuelve a una familia y nunca se manda `fontWeight` con Manrope.
 *
 * `TypeScale` es la escala del mockup; la M3 de las pantallas viejas (`textTheme`, `AppText`) se borró
 * en T20. Lo que hereda todo `Text` sin estilo propio es [BASE_TEXT_STYLE].
 */

export type FontWeight = NonNullable<TextStyle['fontWeight']>;

export function numericWeight(weight: FontWeight | undefined): number {
  if (weight === undefined || weight === 'normal' || weight === 'regular') return 400;
  if (weight === 'bold') return 700;
  if (weight === 'ultralight') return 200;
  if (weight === 'thin') return 100;
  if (weight === 'light') return 300;
  if (weight === 'medium') return 500;
  if (weight === 'semibold') return 600;
  if (weight === 'condensedBold' || weight === 'heavy') return 800;
  if (weight === 'black' || weight === 'condensed') return 900;
  const n = Number(weight);
  return Number.isFinite(n) ? Math.min(900, Math.max(100, Math.round(n / 100) * 100)) : 400;
}

/** Los archivos de Manrope que carga la app (`@expo-google-fonts/manrope`, sin 200/300). */
export type ManropeFamily =
  | 'Manrope_400Regular'
  | 'Manrope_500Medium'
  | 'Manrope_600SemiBold'
  | 'Manrope_700Bold'
  | 'Manrope_800ExtraBold';

type ManropeWeight = 400 | 500 | 600 | 700 | 800;

const manropeFiles: Record<ManropeWeight, ManropeFamily> = {
  400: 'Manrope_400Regular',
  500: 'Manrope_500Medium',
  600: 'Manrope_600SemiBold',
  700: 'Manrope_700Bold',
  800: 'Manrope_800ExtraBold',
};

/**
 * Familia de Manrope que corresponde a un peso. Solo se cargan 400–800 (S2): lo más fino cae a 400
 * y el 900 de las pantallas viejas a 800 (Manrope no tiene 900).
 */
export function manropeFamily(weight: FontWeight | undefined): ManropeFamily {
  const n = Math.min(800, Math.max(400, numericWeight(weight))) as ManropeWeight;
  return manropeFiles[n];
}

function isManrope(family: string | undefined): boolean {
  return family?.startsWith('Manrope_') ?? false;
}

/** `letter-spacing` de CSS en `em` a los px de RN, a centésimas (−0,02 em × 28 = −0,56). */
export function tracking(em: number, fontSize: number): number {
  // `|| 0` evita el −0 de 0 × un tamaño.
  return Math.round(em * fontSize * 100) / 100 || 0;
}

/** Un estilo de `TypeScale`, listo para esparcir en `style` (sin `fontWeight`: ver arriba). */
export interface TypeStyle {
  fontSize: number;
  fontFamily: ManropeFamily;
  /** Sin definir = interlínea natural de la fuente (el `line-height: normal` del mockup). */
  lineHeight?: number;
  letterSpacing: number;
}

function typeStyle(fontSize: number, weight: ManropeWeight, lineHeight?: number, em = 0): TypeStyle {
  return {
    fontSize,
    fontFamily: manropeFiles[weight],
    ...(lineHeight === undefined ? null : { lineHeight }),
    letterSpacing: tracking(em, fontSize),
  };
}

/** Escala tipográfica del mockup (S2): tamaño/peso/interlínea/tracking. */
export const TypeScale = {
  /** 30/800/36/−2 %: «Crea tu cuenta». */
  display: typeStyle(30, 800, 36, -0.02),
  /** 28/800/36/−2 %: título de cada pestaña. */
  screenTitle: typeStyle(28, 800, 36, -0.02),
  /** 26/800/31/−2 %: título del plan. */
  planTitle: typeStyle(26, 800, 31, -0.02),
  /** 24/800/30/−2 %: títulos del login y de la confirmación. */
  headline: typeStyle(24, 800, 30, -0.02),
  /** 22/800: título de hoja. */
  sheetTitle: typeStyle(22, 800),
  /** 19/800/24/−1 %: título de sección y de barra. */
  sectionTitle: typeStyle(19, 800, 24, -0.01),
  /** 17/800: subtítulo de ficha y texto del CTA. */
  subtitle: typeStyle(17, 800),
  /** 16/800/21: título de tarjeta. */
  cardTitle: typeStyle(16, 800, 21),
  /** 15/500/23: párrafo. */
  body: typeStyle(15, 500, 23),
  /** 15/700: etiqueta. */
  label: typeStyle(15, 700),
  /** 14/700: chips y segmentos. */
  chip: typeStyle(14, 700),
  /** 14/800: etiqueta de la pestaña activa. */
  tabLabel: typeStyle(14, 800),
  /** 13/600: metadatos. */
  meta: typeStyle(13, 600),
  /** 12/600 (las insignias del mockup lo suben a 700–800). */
  caption: typeStyle(12, 600),
  /** 10/800/12: mes de la caja de fecha. */
  dateBoxSmall: typeStyle(10, 800, 12),
} as const satisfies Record<string, TypeStyle>;

/** Monospace del detalle técnico de `StatusMessage` (`fontFamily: 'monospace'`). */
export const monospaceFamily = { ios: 'Menlo', others: 'monospace' } as const;

/** Lo que un `Text` deja heredar a los de adentro. `height: null` = altura natural de la fuente. */
export interface BaseTextStyle {
  fontSize: number;
  fontWeight: FontWeight;
  height: number | null;
  letterSpacing: number;
  color: string;
  fontFamily?: string;
}

/**
 * Lo que hereda todo `Text` sin estilo propio (el `bodyMedium` de Flutter): 14, interlínea ×1.43 y
 * letter-spacing 0.25; el color es el `textColor` del tema.
 */
export const BASE_TEXT_STYLE: Omit<BaseTextStyle, 'color' | 'fontFamily'> = {
  fontSize: 14,
  fontWeight: '400',
  height: 1.43,
  letterSpacing: 0.25,
};

export interface TextStyleInput {
  base: BaseTextStyle;
  /** Estilo del sitio (aplanado). */
  style?: TextStyle;
  /** `TextStyle.height`: multiplicador; `null` = natural; sin definir = el heredado. */
  height?: number | null;
}

/**
 * Familia (y peso, solo si la familia no es Manrope) de un texto. Manda la familia propia del sitio;
 * si el sitio pide un peso, el archivo de Manrope de ese peso; si no, la familia heredada del padre
 * (un `Text` anidado se ve como su padre).
 */
function familyFor(style: TextStyle, base: BaseTextStyle, fontWeight: FontWeight): Pick<TextStyle, 'fontFamily' | 'fontWeight'> {
  const own = style.fontFamily;
  if (own) return isManrope(own) ? { fontFamily: own } : { fontFamily: own, fontWeight };
  const inherited = base.fontFamily;
  if (inherited && !isManrope(inherited)) return { fontFamily: inherited, fontWeight };
  if (inherited && style.fontWeight === undefined) return { fontFamily: inherited };
  return { fontFamily: manropeFamily(fontWeight) };
}

/**
 * Mezcla como `DefaultTextStyle.of(context).style.merge(style)` de Flutter: lo que el sitio no
 * fija (altura, letter-spacing, color…) se hereda. En RN `lineHeight` es absoluto, así que se
 * recalcula con el tamaño final.
 */
export function resolveTextStyle({ base, style = {}, height }: TextStyleInput): TextStyle & { fontSize: number } {
  const fontSize = style.fontSize ?? base.fontSize;
  const fontWeight = style.fontWeight ?? base.fontWeight;
  const letterSpacing = style.letterSpacing ?? base.letterSpacing;
  const factor = height !== undefined ? height : base.height;
  const lineHeight = style.lineHeight ?? (factor === null ? undefined : fontSize * factor);

  // Sin `lineHeight`, `fontFamily` ni `fontWeight` del sitio: se ponen solo si corresponden.
  const { lineHeight: _lh, fontFamily: _ff, fontWeight: _fw, ...rest } = style;
  const family = familyFor(style, base, fontWeight);
  return {
    ...rest,
    fontSize,
    letterSpacing,
    color: style.color ?? base.color,
    ...(lineHeight === undefined ? null : { lineHeight }),
    ...family,
  };
}
