import {
  AppTheme,
  Radii,
  contrastRatio,
  darkPalette,
  darkShadows,
  darkTheme,
  lightPalette,
  lightShadows,
  lightTheme,
  linkStyle,
  MIN_TOUCH_TARGET,
  pillRadius,
  touchSlop,
  withAlpha,
  type Palette,
} from '@/ui/theme';

/**
 * Tokens del tema: la paleta neutra (blanco de día, negro de noche, el verde solo como acento) sobre las
 * medidas y la tipografía de «Niebla» (S2 de `odd/tasks/rediseno-niebla.md`). Los valores son los del
 * panel (`apps/panel/src/app.css`). Es la única capa de colores del tema. Si alguno cambia, la app deja
 * de verse igual.
 */
describe('breakpoint', () => {
  it('único: ancho > 640 → rejilla/columnas', () => {
    expect(AppTheme).toEqual({ bpCompact: 640 });
  });
});

describe('paleta neutra', () => {
  it('claro: fondo blanco, grises sin tinte y el verde del panel', () => {
    expect(lightPalette).toEqual({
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
    });
  });

  it('oscuro: fondo negro, tarjetas en gris neutro y el verde claro del panel', () => {
    expect(darkPalette).toEqual({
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
    });
  });

  it('cada tema expone la paleta de su modo', () => {
    expect(lightTheme.palette).toBe(lightPalette);
    expect(darkTheme.palette).toBe(darkPalette);
  });
});

describe('contrastRatio (WCAG 2.x)', () => {
  it('negro sobre blanco = 21:1; un color consigo mismo = 1:1; no importa el orden', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#1C7A4A', '#1C7A4A')).toBeCloseTo(1, 5);
    expect(contrastRatio('#FFFFFF', '#121212')).toBeCloseTo(contrastRatio('#121212', '#FFFFFF'), 10);
  });

  it('valores de referencia', () => {
    // #767676 sobre blanco es el gris más claro que pasa AA (4,54:1).
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeLessThan(4.5);
  });

  it('acepta minúsculas y rechaza colores con transparencia (dependen del fondo)', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(() => contrastRatio('rgba(0, 0, 0, 0.45)', '#FFFFFF')).toThrow(/#RRGGBB/);
  });
});

const palettes: [string, Palette][] = [
  ['claro', lightPalette],
  ['oscuro', darkPalette],
];

/** Los tokens que sí llevan tono: el verde del acento y los avisos. Todo lo demás es neutro. */
const TINTED: ReadonlySet<keyof Palette> = new Set<keyof Palette>([
  'brand',
  'onBrand',
  'brandPressed',
  'mint',
  'onMint',
  'mintBorder',
  'warning',
  'onWarning',
  'danger',
  'dangerBorder',
  'dangerContainer',
  'onDangerContainer',
]);

/** Rojo, verde y azul de un `#RRGGBB` o un `rgba(…)`. */
function channels(color: string): [number, number, number] {
  const rgba = /^rgba\((\d+), (\d+), (\d+), [\d.]+\)$/.exec(color);
  if (rgba) return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])];
  const n = parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

describe.each(palettes)('neutros sin tinte (%s)', (_name, palette) => {
  const neutrals = (Object.keys(palette) as (keyof Palette)[]).filter((token) => !TINTED.has(token));

  it.each(neutrals)('%s: los tres canales a 6 o menos y el verde nunca por encima del rojo', (token) => {
    const [red, green, blue] = channels(palette[token]);
    expect(Math.max(red, green, blue) - Math.min(red, green, blue)).toBeLessThanOrEqual(6);
    expect(green).toBeLessThanOrEqual(red);
  });
});

/** Texto (≥ 4,5:1) sobre el fondo en que lo usa la app. */
const textPairs: [keyof Palette, keyof Palette][] = [
  ['ink', 'background'],
  ['ink', 'surface'],
  ['ink', 'tonal'],
  ['ink', 'field'],
  ['ink', 'activeTab'],
  ['ink', 'thumb'],
  ['ink', 'mint'],
  ['ink', 'dangerContainer'],
  ['inkSecondary', 'tonal'],
  ['inkSecondary', 'surface'],
  ['inkSecondary', 'mint'],
  ['body', 'surface'],
  ['body', 'background'],
  ['body', 'field'],
  ['body', 'mint'],
  ['muted', 'surface'],
  ['muted', 'background'],
  ['muted', 'tonal'],
  ['muted', 'field'],
  ['muted', 'divider'],
  ['muted', 'mint'],
  ['brand', 'surface'],
  ['brand', 'background'],
  ['onBrand', 'brand'],
  ['onBrand', 'brandPressed'],
  ['onMint', 'mint'],
  ['onMint', 'surface'],
  ['onWarning', 'warning'],
  // «Últimos N cupos» en la barra de la ficha va suelto, sin su píldora.
  ['onWarning', 'surface'],
  ['danger', 'surface'],
  ['danger', 'background'],
  ['onDangerContainer', 'dangerContainer'],
  ['onInverse', 'inverse'],
  ['onInverseMuted', 'inverse'],
  // Chip activo: fondo `ink` con texto `surface`.
  ['surface', 'ink'],
];

/**
 * Íconos y bordes que son lo único que identifica al control (≥ 3:1, WCAG 1.4.11). `outline`,
 * `borderStrong`, `border`, `divider`, `handle` y `dangerBorder` quedan fuera a propósito: son
 * decorativos, el control se reconoce por su texto o su ícono (botón «Limpiar», buscador, asa).
 */
const controlPairs: [keyof Palette, keyof Palette][] = [
  ['checkboxBorder', 'surface'],
  ['checkboxBorder', 'background'],
  ['checkboxBorder', 'field'],
  ['muted', 'surface'],
  ['muted', 'tonal'],
  ['onMint', 'mint'],
  ['ink', 'tonal'],
  ['ink', 'surface'],
  ['brand', 'surface'],
  ['brand', 'background'],
];

describe.each(palettes)('contraste de la paleta (%s)', (_name, palette) => {
  it.each(textPairs)('texto %s sobre %s ≥ 4,5:1', (fg, bg) => {
    expect(contrastRatio(palette[fg], palette[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(controlPairs)('ícono o borde de control %s sobre %s ≥ 3:1', (fg, bg) => {
    expect(contrastRatio(palette[fg], palette[bg])).toBeGreaterThanOrEqual(3);
  });
});

describe('tema de cada modo', () => {
  it('brillo de cada tema', () => {
    expect(lightTheme.brightness).toBe('light');
    expect(darkTheme.brightness).toBe('dark');
  });

  it.each([
    ['claro', lightTheme],
    ['oscuro', darkTheme],
  ] as const)('lista blanca (%s): el tema no trae otra capa de colores y los que trae son de la paleta', (_name, theme) => {
    // La capa Material derivada (`colorScheme`, `components`, `diverso`, `textTheme`) se borró en T20 (D-k).
    expect(Object.keys(theme).sort()).toEqual(['brightness', 'pageBackground', 'palette', 'shadows', 'textColor']);
    const colors = new Set<string>(Object.values(theme.palette));
    expect(colors.has(theme.pageBackground)).toBe(true);
    expect(colors.has(theme.textColor)).toBe(true);
  });
});

describe('fondo de página y texto por defecto', () => {
  it('el fondo de página es `background` y el texto por defecto es `ink`', () => {
    expect(lightTheme.pageBackground).toBe('#FFFFFF');
    expect(darkTheme.pageBackground).toBe('#0B0B0B');
    expect(lightTheme.textColor).toBe('#121212');
    expect(darkTheme.textColor).toBe('#F2F2EF');
  });

  it('en claro la tarjeta es blanca sobre blanco: la recortan su borde y el relleno de los campos', () => {
    expect(lightPalette.surface).toBe(lightTheme.pageBackground);
    expect(lightPalette.border).not.toBe(lightPalette.surface);
    expect(lightPalette.field).not.toBe(lightPalette.surface);
  });

  it('en oscuro la tarjeta además se separa del fondo negro', () => {
    expect(darkPalette.surface).not.toBe(darkTheme.pageBackground);
    expect(darkPalette.border).not.toBe(darkPalette.surface);
    expect(darkPalette.field).not.toBe(darkPalette.surface);
  });
});

describe('withAlpha', () => {
  it('devuelve un rgba con la opacidad dada', () => {
    expect(withAlpha('#1F6A4F', 0.1)).toBe('rgba(31, 106, 79, 0.1)');
    expect(withAlpha('#BFC9C2', 0.5)).toBe('rgba(191, 201, 194, 0.5)');
    expect(withAlpha('#FFFFFF', 0.05)).toBe('rgba(255, 255, 255, 0.05)');
  });
});

describe('radios Niebla (S2)', () => {
  it('cada radio del mockup con su uso', () => {
    expect(Radii).toEqual({
      card: 28,
      sheet: 28,
      listCard: 26,
      bar: 24,
      compactCard: 24,
      innerCard: 22,
      railPhoto: 22,
      photo: 20,
      field: 18,
      snackbar: 16,
      badge: 14,
      includeChip: 12,
      checkbox: 7,
    });
  });

  it('las píldoras tienen radio = alto / 2', () => {
    expect(pillRadius(64)).toBe(32);
    expect(pillRadius(40)).toBe(20);
    expect(pillRadius(22)).toBe(11);
  });

  it('área táctil mínima de 44: cuánto agrandar un control más chico', () => {
    expect(MIN_TOUCH_TARGET).toBe(44);
    expect(touchSlop(40)).toBe(2);
    expect(touchSlop(38)).toBe(3);
    expect(touchSlop(22)).toBe(11);
    expect(touchSlop(44)).toBe(0);
    expect(touchSlop(56)).toBe(0);
  });
});

describe('sombras (solo flotantes)', () => {
  it('claro: sombra negra más el borde de 1 px (una tarjeta blanca sobre blanco no se recorta sola)', () => {
    const border = { borderWidth: 1, borderColor: '#E7E7E3' };
    expect(lightShadows).toEqual({
      floating: {
        boxShadow: '0 1px 2px rgba(18, 18, 18, 0.05), 0 8px 24px rgba(18, 18, 18, 0.07), 0 24px 48px rgba(18, 18, 18, 0.08)',
        ...border,
      },
      tabBar: {
        boxShadow: '0 1px 2px rgba(18, 18, 18, 0.06), 0 8px 24px rgba(18, 18, 18, 0.12), 0 20px 40px rgba(18, 18, 18, 0.1)',
        ...border,
      },
      // Va sobre la pista gris: no necesita borde.
      thumb: { boxShadow: '0 1px 2px rgba(18, 18, 18, 0.08), 0 4px 10px rgba(18, 18, 18, 0.08)' },
      menu: { boxShadow: '0 1px 2px rgba(18, 18, 18, 0.08), 0 12px 32px rgba(18, 18, 18, 0.16)', ...border },
      // Las barras inferiores ya tienen su borde superior.
      barUp: { boxShadow: '0 -8px 24px rgba(18, 18, 18, 0.06)' },
      focusRing: { boxShadow: '0 0 0 3px rgba(18, 18, 18, 0.12)' },
    });
  });

  it('oscuro: sombra negra más el borde de 1 px (la sombra sola no se ve sobre fondo oscuro)', () => {
    expect(darkShadows).toEqual({
      floating: { boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)', borderWidth: 1, borderColor: '#242424' },
      tabBar: { boxShadow: '0 8px 24px rgba(0, 0, 0, 0.6)', borderWidth: 1, borderColor: '#333333' },
      // El thumb ya es más claro que la pista.
      thumb: { boxShadow: '0 1px 2px rgba(0, 0, 0, 0.4)' },
      menu: { boxShadow: '0 8px 24px rgba(0, 0, 0, 0.6)', borderWidth: 1, borderColor: '#333333' },
      barUp: { boxShadow: '0 -8px 24px rgba(0, 0, 0, 0.35)' },
      focusRing: { boxShadow: '0 0 0 3px rgba(242, 242, 239, 0.16)' },
    });
  });

  it('cada tema expone las sombras de su modo', () => {
    expect(lightTheme.shadows).toBe(lightShadows);
    expect(darkTheme.shadows).toBe(darkShadows);
  });
});

describe('linkStyle', () => {
  it.each(palettes)('enlace (%s): tinta, con el subrayado del color del texto y sin verde', (_name, palette) => {
    expect(linkStyle(palette)).toStrictEqual({
      color: palette.ink,
      textDecorationLine: 'underline',
    });
  });
});
