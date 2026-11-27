import type { TextStyle } from 'react-native';

/**
 * Tipografía. Niebla usa Manrope 400–800 en TODAS las plataformas (D-d; antes Roboto en Android y
 * web y la fuente del sistema en iOS). Cada peso es su propio archivo y su propia familia
 * (`Manrope_800ExtraBold`, cargada con expo-font en `fonts.ts`): Android no elige archivo por
 * `fontWeight`, y en web un `fontWeight` sobre un archivo de un solo peso sintetiza negritas. Por
 * eso el peso SIEMPRE se resuelve a una familia y nunca se manda `fontWeight` con Manrope.
 *
 * `textTheme` y `AppText` son la escala M3 de las pantallas viejas (T20 la borra); `TypeScale` es la
 * del mockup.
 */

export type FontWeight = NonNullable<TextStyle['fontWeight']>;

/** Un estilo de la escala: `height` es el multiplicador de `TextStyle.height` de Flutter. */
export interface TypographyStyle {
  fontSize: number;
  fontWeight: FontWeight;
  height: number;
  letterSpacing: number;
}

export type TypographyStyleName =
  | 'displayLarge'
  | 'displayMedium'
  | 'displaySmall'
  | 'headlineLarge'
  | 'headlineMedium'
  | 'headlineSmall'
  | 'titleLarge'
  | 'titleMedium'
  | 'titleSmall'
  | 'bodyLarge'
  | 'bodyMedium'
  | 'bodySmall'
  | 'labelLarge'
  | 'labelMedium'
  | 'labelSmall';

/** `ThemeData.light/dark().textTheme` (M3 2021) resuelto. `bodyMedium` es lo que hereda todo Text. */
export const textTheme: Record<TypographyStyleName, TypographyStyle> = {
  displayLarge: { fontSize: 57, fontWeight: '400', height: 1.12, letterSpacing: -0.25 },
  displayMedium: { fontSize: 45, fontWeight: '400', height: 1.16, letterSpacing: 0 },
  displaySmall: { fontSize: 36, fontWeight: '400', height: 1.22, letterSpacing: 0 },
  headlineLarge: { fontSize: 32, fontWeight: '400', height: 1.25, letterSpacing: 0 },
  headlineMedium: { fontSize: 28, fontWeight: '400', height: 1.29, letterSpacing: 0 },
  headlineSmall: { fontSize: 24, fontWeight: '400', height: 1.33, letterSpacing: 0 },
  titleLarge: { fontSize: 22, fontWeight: '400', height: 1.27, letterSpacing: 0 },
  titleMedium: { fontSize: 16, fontWeight: '500', height: 1.5, letterSpacing: 0.15 },
  titleSmall: { fontSize: 14, fontWeight: '500', height: 1.43, letterSpacing: 0.1 },
  bodyLarge: { fontSize: 16, fontWeight: '400', height: 1.5, letterSpacing: 0.5 },
  bodyMedium: { fontSize: 14, fontWeight: '400', height: 1.43, letterSpacing: 0.25 },
  bodySmall: { fontSize: 12, fontWeight: '400', height: 1.33, letterSpacing: 0.4 },
  labelLarge: { fontSize: 14, fontWeight: '500', height: 1.43, letterSpacing: 0.1 },
  labelMedium: { fontSize: 12, fontWeight: '500', height: 1.33, letterSpacing: 0.5 },
  labelSmall: { fontSize: 11, fontWeight: '500', height: 1.45, letterSpacing: 0.5 },
};

/** Escala de TAMAÑOS (`app_text.dart`): solo `fontSize`; el resto lo decide cada sitio. */
export const AppText = {
  micro: 10.5,
  note: 11,
  label: 11.5,
  caption: 12,
  largeCaption: 12.5,
  detail: 13,
  smallBody: 13.5,
  body: 14,
  largeBody: 14.5,
  emphasis: 15,
  largeEmphasis: 15.5,
  subtitle: 16,
  largeSubtitle: 17,
  headingXs: 19,
  headingS: 20,
  headingM: 21,
  headingL: 22,
  headingXl: 24,
  heading2xl: 25,
  heading3xl: 26,
  /** Título de cada pestaña; ver `PageTitle`. */
  pageTitle: 28,
  /** Cifras y códigos que son el dato de la pantalla. */
  figure: 30,
  /** Emoji de categoría cuando hace de foto. */
  photoEmoji: 40,
  /** Nombre de la marca en el panel de bienvenida. */
  brand: 42,
} as const;

const robotoFiles: Record<number, string> = {
  100: 'Roboto_100Thin',
  200: 'Roboto_200ExtraLight',
  300: 'Roboto_300Light',
  400: 'Roboto_400Regular',
  500: 'Roboto_500Medium',
  600: 'Roboto_600SemiBold',
  700: 'Roboto_700Bold',
  800: 'Roboto_800ExtraBold',
  900: 'Roboto_900Black',
};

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

/** Familia de Roboto (expo-google-fonts) que corresponde a un peso. Solo lo viejo; T20 la borra. */
export function robotoFamily(weight: FontWeight | undefined): string {
  return robotoFiles[numericWeight(weight)];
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
  /** 11/800: caja de fecha. */
  dateBox: typeStyle(11, 800),
  /** 10/800/12: mes de la caja de fecha. */
  dateBoxSmall: typeStyle(10, 800, 12),
} as const satisfies Record<string, TypeStyle>;

/** Monospace de `EmptyState.details` (`fontFamily: 'monospace'`). */
export const monospaceFamily = { ios: 'Menlo', others: 'monospace' } as const;

/** Lo que un `DefaultTextStyle` deja heredar. `height: null` = altura natural de la fuente. */
export interface BaseTextStyle {
  fontSize: number;
  fontWeight: FontWeight;
  height: number | null;
  letterSpacing: number;
  color: string;
  fontFamily?: string;
}

export interface TextStyleInput {
  base: BaseTextStyle;
  variant?: TypographyStyleName;
  /** Estilo del sitio (aplanado). */
  style?: TextStyle;
  /** `TextStyle.height`: multiplicador; `null` = natural; sin definir = el heredado. */
  height?: number | null;
}

/**
 * Familia (y peso, solo si la familia no es Manrope) de un texto. Manda la familia propia del sitio;
 * si el sitio pide un peso (o una variante), el archivo de Manrope de ese peso; si no, la familia
 * heredada del padre (un `Text` anidado se ve como su padre).
 */
function familyFor(
  style: TextStyle,
  base: BaseTextStyle,
  fontWeight: FontWeight,
  hasVariant: boolean,
): Pick<TextStyle, 'fontFamily' | 'fontWeight'> {
  const own = style.fontFamily;
  if (own) return isManrope(own) ? { fontFamily: own } : { fontFamily: own, fontWeight };
  const inherited = base.fontFamily;
  if (inherited && !isManrope(inherited)) return { fontFamily: inherited, fontWeight };
  if (inherited && style.fontWeight === undefined && !hasVariant) return { fontFamily: inherited };
  return { fontFamily: manropeFamily(fontWeight) };
}

/**
 * Mezcla como `DefaultTextStyle.of(context).style.merge(style)` de Flutter: lo que el sitio no
 * fija (altura, letter-spacing, color…) se hereda. En RN `lineHeight` es absoluto, así que se
 * recalcula con el tamaño final.
 */
export function resolveTextStyle({
  base,
  variant,
  style = {},
  height,
}: TextStyleInput): TextStyle & { fontSize: number } {
  const v = variant ? textTheme[variant] : undefined;
  const fontSize = style.fontSize ?? v?.fontSize ?? base.fontSize;
  const fontWeight = style.fontWeight ?? v?.fontWeight ?? base.fontWeight;
  const letterSpacing = style.letterSpacing ?? v?.letterSpacing ?? base.letterSpacing;
  const factor = height !== undefined ? height : (v?.height ?? base.height);
  const lineHeight = style.lineHeight ?? (factor === null ? undefined : fontSize * factor);

  // Sin `lineHeight`, `fontFamily` ni `fontWeight` del sitio: se ponen solo si corresponden.
  const { lineHeight: _lh, fontFamily: _ff, fontWeight: _fw, ...rest } = style;
  const family = familyFor(style, base, fontWeight, v !== undefined);
  return {
    ...rest,
    fontSize,
    letterSpacing,
    color: style.color ?? base.color,
    ...(lineHeight === undefined ? null : { lineHeight }),
    ...family,
  };
}
