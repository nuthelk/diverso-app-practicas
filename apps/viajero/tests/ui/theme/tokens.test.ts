import {
  AppInsets,
  AppRadii,
  AppText,
  AppTheme,
  DiversoColors,
  Radii,
  contrastRatio,
  darkPalette,
  darkShadows,
  darkTheme,
  lightPalette,
  lightShadows,
  lightTheme,
  MIN_TOUCH_TARGET,
  pillRadius,
  touchSlop,
  withAlpha,
  type Palette,
  type Theme,
} from '@/ui/theme';

/**
 * Tokens del sistema «Niebla» (S2 de `odd/tasks/rediseno-niebla.md`): el claro son los literales de
 * los mockups (`odd/diseno/niebla/`), el oscuro el derivado de la tabla del plan. El `colorScheme`
 * Material ya no son los literales de Flutter: se deriva de la paleta (D-k) para que las pantallas
 * aún no migradas se vean con la paleta nueva. Si alguno cambia, la app deja de verse igual.
 */
describe('marca y breakpoint', () => {
  it('semillas y breakpoint único', () => {
    expect(AppTheme.seedTraveler).toBe('#0E6E4F');
    expect(AppTheme.seedPanel).toBe('#2D4A73');
    expect(AppTheme.bpCompact).toBe(640);
  });
});

describe('paleta Niebla', () => {
  it('claro: los valores del mockup', () => {
    expect(lightPalette).toEqual({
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
      // El mockup usa #8A9A92 (2,95:1 sobre blanco y 2,69:1 sobre el fondo): se oscurece lo mínimo
      // para que la casilla sin marcar cumpla 3:1 (WCAG 1.4.11) sobre los dos.
      checkboxBorder: '#819189',
      scrim: 'rgba(16, 38, 29, 0.45)',
      photoBadge: 'rgba(16, 38, 29, 0.72)',
      glassButton: 'rgba(255, 255, 255, 0.94)',
    });
  });

  it('oscuro: los valores derivados de la tabla', () => {
    expect(darkPalette).toEqual({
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
    expect(contrastRatio('#0E6E4F', '#0E6E4F')).toBeCloseTo(1, 5);
    expect(contrastRatio('#FFFFFF', '#10261D')).toBeCloseTo(contrastRatio('#10261D', '#FFFFFF'), 10);
  });

  it('valores de referencia', () => {
    // #767676 sobre blanco es el gris más claro que pasa AA (4,54:1).
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeLessThan(4.5);
  });

  it('acepta minúsculas y rechaza colores con transparencia (dependen del fondo)', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(() => contrastRatio('rgba(16, 38, 29, 0.45)', '#FFFFFF')).toThrow(/#RRGGBB/);
  });
});

const palettes: [string, Palette][] = [
  ['claro', lightPalette],
  ['oscuro', darkPalette],
];

/** Texto (≥ 4,5:1) sobre el fondo en que lo usa el mockup. */
const textPairs: [keyof Palette, keyof Palette][] = [
  ['ink', 'background'],
  ['ink', 'surface'],
  ['ink', 'tonal'],
  ['ink', 'selectedTint'],
  ['ink', 'mint'],
  ['inkSecondary', 'tonal'],
  ['inkSecondary', 'surface'],
  ['body', 'surface'],
  ['body', 'background'],
  ['muted', 'surface'],
  ['muted', 'background'],
  ['muted', 'tonal'],
  ['muted', 'selectedTint'],
  ['brand', 'surface'],
  ['brand', 'background'],
  ['brand', 'selectedTint'],
  ['brand', 'mint'],
  ['onBrand', 'brand'],
  ['onBrand', 'brandPressed'],
  ['onMint', 'mint'],
  ['onWarning', 'warning'],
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
  ['muted', 'surface'],
  ['onMint', 'mint'],
  ['ink', 'tonal'],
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

describe('colorScheme Material derivado de la paleta (D-k)', () => {
  it('claro: cada rol sale de un token de la paleta', () => {
    expect(lightTheme.colorScheme).toEqual({
      primary: '#0E6E4F',
      onPrimary: '#FFFFFF',
      primaryContainer: '#CFEBDD',
      onPrimaryContainer: '#0A4A37',
      secondary: '#2C4037',
      onSecondary: '#FFFFFF',
      secondaryContainer: '#E3EAE5',
      onSecondaryContainer: '#2C4037',
      tertiary: '#0E6E4F',
      onTertiary: '#FFFFFF',
      tertiaryContainer: '#CFEBDD',
      onTertiaryContainer: '#0A4A37',
      error: '#B3261E',
      onError: '#FFFFFF',
      errorContainer: '#FBE3E0',
      onErrorContainer: '#8C1D18',
      surface: '#FFFFFF',
      onSurface: '#10261D',
      onSurfaceVariant: '#4F5F57',
      surfaceContainerLowest: '#FFFFFF',
      surfaceContainerLow: '#FFFFFF',
      surfaceContainer: '#FFFFFF',
      surfaceContainerHigh: '#E3EAE5',
      surfaceContainerHighest: '#D5E0D9',
      surfaceDim: '#F2F5F2',
      surfaceBright: '#FFFFFF',
      // Las pantallas viejas usan `outline` también como color de texto: va `muted` (legible), no
      // el `outline` decorativo de la paleta.
      outline: '#4F5F57',
      outlineVariant: '#DDE5DF',
      inverseSurface: '#10261D',
      onInverseSurface: '#FFFFFF',
      inversePrimary: '#5CC79E',
      shadow: '#000000',
      scrim: '#000000',
      surfaceTint: '#0E6E4F',
    });
  });

  it('oscuro: cada rol sale de un token de la paleta', () => {
    expect(darkTheme.colorScheme).toEqual({
      primary: '#5CC79E',
      onPrimary: '#05261B',
      primaryContainer: '#1E4536',
      onPrimaryContainer: '#BDE9D3',
      secondary: '#CBD8D1',
      onSecondary: '#16211C',
      secondaryContainer: '#22312A',
      onSecondaryContainer: '#CBD8D1',
      tertiary: '#5CC79E',
      onTertiary: '#05261B',
      tertiaryContainer: '#1E4536',
      onTertiaryContainer: '#BDE9D3',
      error: '#FFB4AB',
      onError: '#16211C',
      errorContainer: '#4A1D19',
      onErrorContainer: '#FFDAD6',
      surface: '#16211C',
      onSurface: '#E7EFEA',
      onSurfaceVariant: '#9DAFA6',
      surfaceContainerLowest: '#16211C',
      surfaceContainerLow: '#16211C',
      surfaceContainer: '#16211C',
      surfaceContainerHigh: '#22312A',
      surfaceContainerHighest: '#2F4038',
      surfaceDim: '#0E1613',
      surfaceBright: '#16211C',
      outline: '#9DAFA6',
      outlineVariant: '#273630',
      inverseSurface: '#E7EFEA',
      onInverseSurface: '#10261D',
      inversePrimary: '#0E6E4F',
      shadow: '#000000',
      scrim: '#000000',
      surfaceTint: '#5CC79E',
    });
  });

  it('brillo de cada tema', () => {
    expect(lightTheme.brightness).toBe('light');
    expect(darkTheme.brightness).toBe('dark');
  });

  const themes: [string, Theme][] = [
    ['claro', lightTheme],
    ['oscuro', darkTheme],
  ];

  it.each(themes)('pares de contenido Material legibles (%s)', (_name, theme) => {
    const cs = theme.colorScheme;
    const pairs: [string, string][] = [
      [cs.onPrimary, cs.primary],
      [cs.onPrimaryContainer, cs.primaryContainer],
      [cs.onSecondaryContainer, cs.secondaryContainer],
      [cs.onTertiaryContainer, cs.tertiaryContainer],
      [cs.onError, cs.error],
      [cs.onErrorContainer, cs.errorContainer],
      [cs.onSurface, cs.surface],
      [cs.onSurfaceVariant, cs.surface],
      [cs.onSurfaceVariant, cs.surfaceContainerHigh],
      [cs.outline, cs.surface],
      [cs.onInverseSurface, cs.inverseSurface],
      [cs.inversePrimary, cs.inverseSurface],
      [cs.primary, theme.pageBackground],
      [cs.error, theme.pageBackground],
    ];
    for (const [fg, bg] of pairs) {
      expect([fg, bg, contrastRatio(fg, bg) >= 4.5]).toEqual([fg, bg, true]);
    }
  });
});

describe('fondo de página y texto por defecto', () => {
  it('el fondo de página es `background` y el texto por defecto es `ink`', () => {
    expect(lightTheme.pageBackground).toBe('#F2F5F2');
    expect(darkTheme.pageBackground).toBe('#0E1613');
    expect(lightTheme.textColor).toBe('#10261D');
    expect(darkTheme.textColor).toBe('#E7EFEA');
  });

  it('el fondo de página NO es surface: las tarjetas blancas se recortan sobre él', () => {
    expect(lightTheme.pageBackground).not.toBe(lightTheme.colorScheme.surface);
    expect(darkTheme.pageBackground).not.toBe(darkTheme.colorScheme.surface);
  });
});


describe('DiversoColors', () => {
  it('valores literales, iguales en claro y oscuro', () => {
    const expected = {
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
    expect(lightTheme.diverso).toEqual(expected);
    expect(darkTheme.diverso).toEqual(expected);
  });

  it('paleta de agencias en su orden', () => {
    expect(DiversoColors.agencyPalette).toEqual([
      '#0E6E4F',
      '#2D4A73',
      '#7A4A21',
      '#6B3A5B',
      '#1F6F7A',
      '#8A4B14',
      '#4A6A2A',
      '#4F4A8A',
    ]);
  });
});

describe('withAlpha', () => {
  it('equivale a Color.withValues(alpha:) de Flutter', () => {
    expect(withAlpha('#1F6A4F', 0.1)).toBe('rgba(31, 106, 79, 0.1)');
    expect(withAlpha('#BFC9C2', 0.5)).toBe('rgba(191, 201, 194, 0.5)');
    expect(withAlpha('#FFFFFF', 0.05)).toBe('rgba(255, 255, 255, 0.05)');
  });
});

describe('escala de tamaños, espaciados y radios', () => {
  it('AppText', () => {
    expect(AppText).toEqual({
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
      pageTitle: 28,
      figure: 30,
      photoEmoji: 40,
      brand: 42,
    });
  });

  it('AppInsets como padding de RN', () => {
    expect(AppInsets.list).toEqual({
      paddingLeft: 20,
      paddingTop: 4,
      paddingRight: 20,
      paddingBottom: 24,
    });
    expect(AppInsets.roomyList).toEqual({
      paddingLeft: 20,
      paddingTop: 8,
      paddingRight: 20,
      paddingBottom: 24,
    });
    expect(AppInsets.betweenCards).toEqual({ paddingBottom: 14 });
    expect(AppInsets.card).toEqual({ padding: 14 });
    expect(AppInsets.wideCard).toEqual({ padding: 16 });
    expect(AppInsets.largeCard).toEqual({ padding: 18 });
    expect(AppInsets.content).toEqual({ padding: 20 });
    expect(AppInsets.screen).toEqual({ padding: 24 });
  });

  it('AppRadii', () => {
    expect(AppRadii).toEqual({ field: 14, control: 12, card: 20, sheet: 28, pill: 999 });
  });
});

describe('radios Niebla (S2)', () => {
  it('cada radio del mockup con su uso', () => {
    expect(Radii).toEqual({
      card: 28,
      sheet: 28,
      cta: 28,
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

describe('sombras Niebla (solo flotantes)', () => {
  it('claro: las sombras del mockup, sin borde', () => {
    expect(lightShadows).toEqual({
      floating: {
        boxShadow:
          '0 1px 2px rgba(16, 38, 29, 0.06), 0 8px 24px rgba(16, 38, 29, 0.09), 0 24px 48px rgba(16, 38, 29, 0.09)',
      },
      tabBar: {
        boxShadow:
          '0 1px 2px rgba(16, 38, 29, 0.06), 0 8px 24px rgba(16, 38, 29, 0.12), 0 20px 40px rgba(16, 38, 29, 0.1)',
      },
      thumb: { boxShadow: '0 1px 2px rgba(16, 38, 29, 0.08), 0 4px 10px rgba(16, 38, 29, 0.08)' },
      menu: { boxShadow: '0 1px 2px rgba(16, 38, 29, 0.08), 0 12px 32px rgba(16, 38, 29, 0.16)' },
      barUp: { boxShadow: '0 -8px 24px rgba(16, 38, 29, 0.06)' },
      focusRing: { boxShadow: '0 0 0 3px rgba(14, 110, 79, 0.16)' },
    });
  });

  it('oscuro: sombra negra más el borde de 1 px (la sombra sola no se ve sobre fondo oscuro)', () => {
    const lifted = {
      boxShadow: '0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.35)',
      borderWidth: 1,
      borderColor: '#273630',
    };
    expect(darkShadows).toEqual({
      floating: lifted,
      tabBar: lifted,
      thumb: lifted,
      menu: lifted,
      // Las barras inferiores ya tienen su borde superior: solo cambia la sombra.
      barUp: { boxShadow: '0 -8px 24px rgba(0, 0, 0, 0.35)' },
      focusRing: { boxShadow: '0 0 0 3px rgba(92, 199, 158, 0.16)' },
    });
  });

  it('cada tema expone las sombras de su modo', () => {
    expect(lightTheme.shadows).toBe(lightShadows);
    expect(darkTheme.shadows).toBe(darkShadows);
  });
});
