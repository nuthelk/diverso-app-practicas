import { describe, expect, it } from 'vitest';
// (vitest corre en Node: los tests leen del disco con node:fs)
import { readFileSync } from 'node:fs';

// (vitest vacía los `?raw` de CSS, así que se leen del disco; las pruebas corren desde la raíz de la app)
const css = readFileSync('src/app.css', 'utf8');
const fonts = readFileSync('src/fonts.css', 'utf8');
const sourceFiles = import.meta.glob('/src/**/*.{tsx,ts}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// `app.css` es la única fuente de los tokens visuales (rediseño: base blanca y casi negra con un acento verde, claro y
// oscuro). Aquí se fijan los nombres por rol, que cada tema los defina todos y que los pares de texto/fondo lleguen a AA.

function block(selector: string): Record<string, string> {
  const start = css.search(new RegExp(String.raw`^${selector.replace('.', String.raw`\.`)} \{`, 'm'));
  expect(start, `bloque ${selector}`).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((x) => [x[1], x[2].trim()]));
}

const light = block(':root');
const dark = block('.dark');

const TOKEN_NAMES = [
  'canvas', 'surface', 'surface-2', 'sunken', 'hover', 'line', 'line-strong', 'edge',
  'ink', 'ink-2', 'ink-3', 'ink-4',
  'primary', 'on-primary', 'primary-hover',
  'hero', 'on-hero', 'on-hero-2', 'hero-line',
  'accent', 'accent-soft', 'on-accent', 'accent-bright',
  'ok', 'ok-soft', 'on-ok', 'warn', 'warn-soft', 'bad', 'bad-soft', 'on-bad', 'info', 'info-soft',
  'star', 'focus', 'focus-on-hero', 'knob', 'bar', 'bar-hi', 'c1', 'c2', 'c3', 'c4', 'c5',
  'tint-green', 'tint-green-ink', 'tint-blue', 'tint-blue-ink', 'tint-amber', 'tint-amber-ink', 'tint-rose', 'tint-rose-ink',
  'haze',
];

// Los nombres que tenían los colores antes de ponerles nombre de rol (niebla, bosque, helecho, heliconia…).
const OLD_TOKEN_NAMES = 'fog-2|fog|on-forest-2|on-forest|forest-2|forest|on-fern|fern|moss|filled|on-heliconia|heliconia-bg|heliconia|peak|sandbox-bg|sandbox-ink|halo-forest|halo';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('tokens de app.css', () => {
  it('claro y oscuro definen cada token por rol', () => {
    for (const n of TOKEN_NAMES) {
      expect(light[n], `claro --${n}`).toBeTruthy();
      expect(dark[n], `oscuro --${n}`).toBeTruthy();
    }
  });

  it('cada token con color tiene su utilidad de Tailwind (menos los de uso por variable)', () => {
    const varOnly = ['focus-on-hero', 'haze'];
    for (const n of TOKEN_NAMES.filter((t) => !varOnly.includes(t))) {
      expect(css, `--color-${n}`).toMatch(new RegExp(String.raw`--color-${n}:\s*var\(--${n}\);`));
    }
  });

  it('el claro es el de base.css (blanco y casi negro): fondo, tinta, acción principal, acento y alerta', () => {
    expect([light.canvas, light.surface, light.sunken, light.line]).toEqual(['#f4f4f1', '#ffffff', '#efefeb', '#e7e7e3']);
    expect([light.ink, light['ink-2'], light['ink-3']]).toEqual(['#121212', '#53534e', '#696963']);
    expect([light.primary, light['on-primary'], light['primary-hover']]).toEqual(['#121212', '#ffffff', '#2b2b2b']);
    expect([light.hero, light['on-hero'], light['on-hero-2'], light['hero-line']]).toEqual(['#121212', '#f4f4f1', '#a9a9a3', 'rgb(255 255 255 / 0.09)']);
    expect([light.accent, light['accent-soft'], light['on-accent'], light['accent-bright']]).toEqual(['#1c7a4a', '#e5f2ea', '#ffffff', '#37b874']);
    expect([light.bad, light['bad-soft'], light.warn, light['warn-soft'], light.info, light['info-soft']]).toEqual([
      '#b42318', '#fcebe8', '#8a5300', '#fbefd6', '#1f5aa6', '#e7effa',
    ]);
    expect(light.focus).toBe('#2563eb');
  });

  it('dos valores del claro se oscurecen respecto a base.css para llegar al contraste: borde de controles (3:1 sobre el fondo) y estrellas (AA)', () => {
    expect([light.edge, light.star]).toEqual(['#8b8b85', '#a66300']);
  });

  it('el oscuro es el de base.css: casi negro con un bloque verde oscuro y el acento verde claro', () => {
    expect([dark.canvas, dark.surface, dark['surface-2'], dark.sunken, dark.line, dark.edge]).toEqual(['#0b0b0b', '#141414', '#181818', '#1f1f1f', '#242424', '#6e6e69']);
    expect([dark.ink, dark['ink-2'], dark['ink-3']]).toEqual(['#f2f2ef', '#b3b3ad', '#8f8f89']);
    expect([dark.primary, dark['on-primary'], dark['primary-hover']]).toEqual(['#f2f2ef', '#0e0e0e', '#d9d9d4']);
    expect([dark.hero, dark['on-hero'], dark['on-hero-2'], dark['hero-line']]).toEqual(['#10251a', '#eaf4ee', '#9db8a8', 'rgb(255 255 255 / 0.07)']);
    expect([dark.accent, dark['accent-soft'], dark['on-accent']]).toEqual(['#4cc38a', '#122a1d', '#06120b']);
    expect([dark.bad, dark['bad-soft'], dark.warn, dark['warn-soft'], dark.star, dark.focus]).toEqual([
      '#f28b7d', '#2e1512', '#e9b25a', '#2a2010', '#e9b25a', '#7ea6ff',
    ]);
    expect(dark.haze).toBe('rgb(255 255 255 / 0.06)');
  });

  it('«ok» es el verde de éxito y es el mismo del acento en ambos temas', () => {
    expect([light.ok, light['ok-soft'], light['on-ok']]).toEqual([light.accent, light['accent-soft'], light['on-accent']]);
    expect([dark.ok, dark['ok-soft'], dark['on-ok']]).toEqual([dark.accent, dark['accent-soft'], dark['on-accent']]);
  });

  it('el éxito usa «ok» y la etiqueta lleva un punto de su color; la hoja impresa oscurece el verde', () => {
    expect(css).toMatch(/\.pill-ok \{[^}]*background: var\(--ok-soft\);[^}]*color: var\(--ok\);/);
    expect(css).toMatch(/\.pill::before \{[^}]*background: currentColor;/);
    // La hoja impresa es clara aun en oscuro: el verde de éxito se oscurece.
    const print = css.slice(css.indexOf('@media print'));
    expect(print).toMatch(/--ok:\s*#1f4d2a;/);
  });

  it('el bloque oscuro (`.hero`) trae su propio anillo de foco y su píldora clara', () => {
    expect(css).toMatch(/\.hero \{\s*--focus-ring: var\(--focus-on-hero\);/);
    expect(css).toMatch(/:focus-visible \{[^}]*var\(--focus-ring, var\(--focus\)\)/);
    expect(css).toMatch(/\.hero \.pill \{[^}]*var\(--on-hero\)/);
  });

  const TEXT_PAIRS: [string, string][] = [
    ['ink', 'canvas'], ['ink', 'surface'], ['ink', 'sunken'], ['ink-2', 'canvas'], ['ink-2', 'sunken'], ['ink-2', 'surface'], ['ink-2', 'surface-2'],
    ['ink-3', 'surface'], ['ink-3', 'canvas'], ['ink-3', 'sunken'], ['ink-3', 'surface-2'],
    ['on-hero', 'hero'], ['on-hero-2', 'hero'], ['on-primary', 'primary'], ['primary', 'surface'], ['primary', 'canvas'],
    ['on-accent', 'accent'], ['accent', 'surface'], ['accent', 'canvas'],
    ['on-ok', 'ok'], ['ok', 'surface'], ['ok', 'canvas'], ['ok', 'ok-soft'],
    ['on-bad', 'bad'], ['bad', 'bad-soft'], ['bad', 'surface'], ['bad', 'canvas'],
    ['warn', 'warn-soft'], ['info', 'info-soft'], ['star', 'surface'], ['ink', 'bar'],
    ['tint-green-ink', 'tint-green'], ['tint-blue-ink', 'tint-blue'], ['tint-amber-ink', 'tint-amber'], ['tint-rose-ink', 'tint-rose'],
  ];
  const CONTROL_PAIRS: [string, string][] = [['edge', 'surface'], ['edge', 'canvas'], ['focus', 'canvas'], ['focus', 'surface'], ['focus-on-hero', 'hero']];

  for (const [themeName, t] of [['claro', light], ['oscuro', dark]] as const) {
    it(`${themeName}: el texto llega a AA (4,5:1) en los pares del Shell y de las tarjetas`, () => {
      const failing = TEXT_PAIRS.map(([f, b]) => [f, b, contrast(t[f], t[b])] as const).filter(([, , c]) => c < 4.5);
      expect(failing).toEqual([]);
    });
    it(`${themeName}: bordes de controles y anillo de foco llegan a 3:1`, () => {
      const failing = CONTROL_PAIRS.map(([f, b]) => [f, b, contrast(t[f], t[b])] as const).filter(([, , c]) => c < 3);
      expect(failing).toEqual([]);
    });
  }

  it('ya no quedan los alias temporales (suave, pista, ok-ink…) ni las escalas slate, brand e ink de antes del rediseño', () => {
    expect(css).not.toMatch(/--(suave|pista|barra|acento-ink|ok-ink|alert-ink|error-ink|color-dorado):/);
    // (la escala vieja era ink 50…900; la tinta de ahora es ink, ink 2, 3 y 4, sin centenas)
    expect(css).not.toMatch(/--color-(?:(?:slate|brand|paper)[-\w]*|ink-\d{2,3}):/);
    expect(css).not.toMatch(/--color-(suave|pista|barra|acento-ink|ok-ink|alert-ink|error-ink):/);
  });

  it('ninguna pantalla usa ya los nombres antiguos', () => {
    const legacyNames = /(?<![\w-])(?:[\w:-]*:)?(?:text|bg|border|ring|accent|fill|stroke|divide|shadow)-(?:suave|pista|barra|acento-ink|ok-ink|alert-ink|error-ink|paper|dorado|(?:slate|brand|ink)-\d{2,3})(?![\w-])/;
    const offenders = Object.entries(sourceFiles)
      .filter(([, text]) => legacyNames.test(text))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });

  it('ni app.css ni las pantallas usan los nombres de color de antes de los roles (fog, forest, fern, heliconia…) ni `.canopy`', () => {
    const oldToken = new RegExp(
      String.raw`(?:(?<![\w-])(?:bg|text|border|ring|accent|fill|stroke|divide|shadow|outline|decoration|caret|placeholder)-|--(?:color-)?)(?:${OLD_TOKEN_NAMES})(?![\w-])`,
    );
    const offenders = [...Object.entries(sourceFiles), ['/src/app.css', css] as const]
      .filter(([, text]) => oldToken.test(text) || /\bcanopy\b/.test(text))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });
});

describe('tipografías', () => {
  it('texto con la fuente del sistema y títulos y cifras en Barlow con DIN del sistema de respaldo, sin serif', () => {
    expect(css).toMatch(
      /--font-sans:\s*"Segoe UI Variable Text", "Segoe UI Variable", "Segoe UI", -apple-system, BlinkMacSystemFont, "SF Pro Text", Roboto, "Helvetica Neue", Arial, sans-serif;/,
    );
    expect(css).toMatch(/--font-display:\s*"Barlow", "Bahnschrift", "DIN Alternate", var\(--font-sans\);/);
    expect(css).not.toContain('--font-titulo');
    expect(css).not.toContain('Atkinson');
    expect(fonts).not.toContain('Newsreader');
    expect(css).toMatch(/html \{\s*font-family: var\(--font-sans\)/);
    expect(css).toMatch(/h1,\s*h2,\s*h3,\s*h4 \{\s*font-family: var\(--font-display\)/);
    expect(css).toContain('lining-nums');
  });

  it('los títulos de sección y las cifras usan la fuente de títulos; las cifras llevan números de ancho fijo', () => {
    expect(css).toMatch(/\.section-title \{[^}]*font-family: var\(--font-display\)/);
    expect(css).toMatch(/\.figure \{[^}]*font-family: var\(--font-display\);[^}]*tabular-nums/);
  });

  it('la escala es de 7 pasos (12/13/14/16/18/28 px y la cifra grande de 27), cada uno con su interlineado', () => {
    const scale = Object.fromEntries([...css.matchAll(/--text-([\w-]+):\s*(\d+)px;/g)].map((m) => [m[1], Number(m[2])]));
    expect(scale).toEqual({ note: 12, detail: 13, body: 14, lead: 16, section: 18, page: 28, 'figure-lg': 27 });
    for (const step of Object.keys(scale)) expect(css, `--text-${step}--line-height`).toMatch(new RegExp(String.raw`--text-${step}--line-height:\s*[\d.]+;`));
  });

  it('el cuerpo usa el paso «cuerpo» y las clases compartidas no traen tamaños en px sueltos', () => {
    expect(css).toMatch(/body \{[^}]*font-size: var\(--text-body\)/);
    const components = css.slice(css.indexOf('@layer components'));
    expect(components.match(/font-size:\s*\d+(\.\d+)?px/g) ?? []).toEqual([]);
  });

  it('los radios de base.css son tokens: soft 8, block 12, card 16, sheet 24, campo 10 y píldora', () => {
    for (const [name, value] of [
      ['soft', '8px'],
      ['block', '12px'],
      ['card', '16px'],
      ['sheet', '24px'],
      ['field', '10px'],
      ['pill', '999px'],
    ]) {
      expect(css, `--radius-${name}`).toContain(`--radius-${name}: ${value};`);
    }
    const components = css.slice(css.indexOf('@layer components'));
    expect(components.match(/border-radius:\s*\d+px/g) ?? []).toEqual([]);
  });

  it('autoalojadas: solo woff2 de @fontsource, Barlow 500 y 600, latin y latin-ext, con font-display: swap', () => {
    const faces = fonts.match(/@font-face \{[\s\S]*?\n\}/g)!;
    expect(faces.length).toBe(4); // Barlow 500/600 × latin y latin-ext
    for (const c of faces) {
      expect(c).toContain("font-family: 'Barlow'");
      expect(c).toContain('font-display: swap');
      expect(c).toMatch(/url\('@fontsource\/barlow\/files\/barlow-(latin|latin-ext)-(500|600)-normal\.woff2'\) format\('woff2'\)/);
      expect(c).toContain('unicode-range');
      expect(c).not.toMatch(/\.woff['")]/);
    }
    expect(faces.filter((c) => c.includes('font-weight: 500')).length).toBe(2);
    expect(faces.filter((c) => c.includes('font-weight: 600')).length).toBe(2);
  });
});

describe('codificación de las hojas de estilo', () => {
  it('app.css y fonts.css están en UTF-8 válido (los comentarios con tildes no se corrompen)', () => {
    for (const file of ['src/app.css', 'src/fonts.css']) {
      const bytes = readFileSync(file);
      expect(() => new TextDecoder('utf-8', { fatal: true }).decode(bytes), file).not.toThrow();
    }
  });
});
