import { describe, expect, it } from 'vitest';
// (vitest corre en Node: los tests leen del disco con node:fs)
import { readFileSync } from 'node:fs';

// (vitest vacía los `?raw` de CSS, así que se leen del disco; las pruebas corren desde la raíz de la app)
const css = readFileSync('src/app.css', 'utf8');
const fonts = readFileSync('src/fonts.css', 'utf8');
const sourceFiles = import.meta.glob('/src/**/*.{tsx,ts}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// `app.css` es la única fuente de los tokens visuales (paleta «Bosque de niebla», claro y oscuro). Aquí se fijan los
// nombres del artboard, que cada tema los defina todos y que los pares de texto/fondo del Shell lleguen a AA.

function block(selector: string): Record<string, string> {
  const start = css.search(new RegExp(String.raw`^${selector.replace('.', String.raw`\.`)} \{`, 'm'));
  expect(start, `bloque ${selector}`).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((x) => [x[1], x[2].trim()]));
}

const light = block(':root');
const dark = block('.dark');

const TOKEN_NAMES = [
  'fog', 'fog-2', 'surface', 'line', 'edge', 'ink', 'ink-2', 'ink-3', 'forest', 'forest-2',
  'on-forest', 'on-forest-2', 'fern', 'on-fern', 'ok', 'on-ok', 'moss', 'filled', 'heliconia', 'on-heliconia',
  'heliconia-bg', 'peak', 'sandbox-bg', 'sandbox-ink', 'halo', 'halo-forest', 'haze',
];

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('tokens de app.css', () => {
  it('claro y oscuro definen cada token del artboard 02', () => {
    for (const n of TOKEN_NAMES) {
      expect(light[n], `claro --${n}`).toBeTruthy();
      expect(dark[n], `oscuro --${n}`).toBeTruthy();
    }
  });

  it('los valores son los del bloque «Tokens propuestos» del artboard (muestra en ambos temas)', () => {
    expect([light.fog, light.forest, light.fern, light.heliconia, light['sandbox-bg']]).toEqual(['#edf0ea', '#1d382a', '#3a6b43', '#b5361e', '#f4e8c6']);
  });

  it('el oscuro es el «Grafito neutro + índigo» (design/panel-dark-palette/01): superficies y tinta neutras, un solo acento índigo', () => {
    expect([dark.fog, dark['fog-2'], dark.surface, dark.line, dark.edge]).toEqual(['#121212', '#191919', '#1f1f1f', '#343434', '#858585']);
    expect([dark.ink, dark['ink-2'], dark['ink-3']]).toEqual(['#ededed', '#bfbfbf', '#9d9d9d']);
    expect([dark.forest, dark['forest-2'], dark['on-forest'], dark['on-forest-2']]).toEqual(['#0b0b0b', '#242424', '#ededed', '#b3b3b3']);
    expect([dark.fern, dark['on-fern'], dark.moss, dark.filled]).toEqual(['#a9b6fb', '#14173d', '#6fcf8e', '#2c3052']);
    expect([dark.heliconia, dark['on-heliconia'], dark['heliconia-bg'], dark.peak]).toEqual(['#ff9a8c', '#2b0c08', '#3b1b19', '#f0c04e']);
    expect([dark['sandbox-bg'], dark['sandbox-ink'], dark.halo, dark['halo-forest'], dark.haze]).toEqual(['#352f17', '#f0dfa0', '#7dd3fc', '#7dd3fc', 'rgb(255 255 255 / 0.06)']);
  });

  it('«ok» es el verde de éxito, aparte del acento: en claro conserva el helecho de siempre y en oscuro es el verde del artboard', () => {
    expect([light.ok, light['on-ok']]).toEqual([light.fern, light['on-fern']]);
    expect([dark.ok, dark['on-ok']]).toEqual(['#6fcf8e', '#0b1f11']);
    expect(dark.ok).not.toBe(dark.fern);
    expect(css).toMatch(/--color-ok:\s*var\(--ok\);/);
    expect(css).toMatch(/--color-on-ok:\s*var\(--on-ok\);/);
  });

  it('el éxito usa «ok», no el acento: la píldora «ok» y la hoja impresa', () => {
    expect(css).toMatch(/\.pill-ok \{[^}]*color-mix\(in srgb, var\(--ok\) 10%, transparent\);[^}]*color: var\(--ok\);/);
    expect(css).not.toMatch(/\.pill-ok \{[^}]*var\(--fern\)/);
    // La hoja impresa es clara aun en oscuro: el verde de éxito se oscurece igual que el acento.
    const print = css.slice(css.indexOf('@media print'));
    expect(print).toMatch(/--ok:\s*#1f4d2a;/);
  });

  const TEXT_PAIRS: [string, string][] = [
    ['ink', 'fog'], ['ink', 'surface'], ['ink-2', 'fog'], ['ink-2', 'fog-2'], ['ink-2', 'surface'],
    ['ink-3', 'surface'], ['ink-3', 'fog'], ['on-forest', 'forest'], ['on-forest-2', 'forest'], ['on-forest', 'forest-2'],
    ['on-forest-2', 'forest-2'], ['on-fern', 'fern'], ['fern', 'surface'], ['fern', 'fog'], ['on-ok', 'ok'], ['ok', 'surface'], ['ok', 'fog'], ['ok', 'fog-2'], ['on-heliconia', 'heliconia'],
    ['heliconia', 'heliconia-bg'], ['heliconia', 'fog'], ['sandbox-ink', 'sandbox-bg'], ['peak', 'surface'], ['ink', 'filled'],
  ];
  const CONTROL_PAIRS: [string, string][] = [['edge', 'surface'], ['edge', 'fog'], ['halo', 'fog'], ['halo-forest', 'forest']];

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

  it('ya no quedan los alias temporales (suave, hover, ok-ink…) ni las escalas slate, brand e ink de antes del rediseño', () => {
    expect(css).not.toMatch(/--(suave|hover|pista|barra|acento-ink|ok-ink|alert-ink|error-ink|color-dorado):/);
    // (la escala vieja era ink 50…900; la tinta de ahora es ink, ink 2 e ink 3, sin centenas)
    expect(css).not.toMatch(/--color-(?:(?:slate|brand|paper)[-\w]*|ink-\d{2,3}):/);
    expect(css).not.toMatch(/--color-(suave|hover|pista|barra|acento-ink|ok-ink|alert-ink|error-ink):/);
  });

  it('ninguna pantalla usa ya los nombres antiguos', () => {
    const legacyNames = /(?<![\w-])(?:[\w:-]*:)?(?:text|bg|border|ring|accent|fill|stroke|divide|shadow)-(?:suave|hover|pista|barra|acento-ink|ok-ink|alert-ink|error-ink|paper|dorado|(?:slate|brand|ink)-\d{2,3})(?![\w-])/;
    const offenders = Object.entries(sourceFiles)
      .filter(([, text]) => legacyNames.test(text))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });
});

describe('tipografías', () => {
  it('interfaz, títulos y cifras en Atkinson Hyperlegible Next, sin serif', () => {
    expect(css).toMatch(/--font-sans:\s*"Atkinson Hyperlegible Next", Calibri/);
    expect(css).not.toContain('--font-titulo');
    expect(fonts).not.toContain('Newsreader');
    expect(css).toMatch(/h1,\s*h2,\s*h3,\s*h4 \{\s*font-family: var\(--font-sans\)/);
    expect(css).toContain('lining-nums');
  });

  it('la escala es de 7 pasos (12/14/16/18/22/28/36 px), cada uno con su interlineado', () => {
    const scale = Object.fromEntries([...css.matchAll(/--text-([\w-]+):\s*(\d+)px;/g)].map((m) => [m[1], Number(m[2])]));
    expect(scale).toEqual({ note: 12, detail: 14, body: 16, lead: 18, section: 22, page: 28, 'figure-lg': 36 });
    for (const step of Object.keys(scale)) expect(css, `--text-${step}--line-height`).toMatch(new RegExp(String.raw`--text-${step}--line-height:\s*[\d.]+;`));
  });

  it('el cuerpo usa el paso «cuerpo» y las clases compartidas no traen tamaños en px sueltos', () => {
    expect(css).toMatch(/body \{[^}]*font-size: var\(--text-body\)/);
    const components = css.slice(css.indexOf('@layer components'));
    expect(components.match(/font-size:\s*\d+(\.\d+)?px/g) ?? []).toEqual([]);
  });

  it('los radios del artboard son tokens: hoja, hoja chica, hoja grande, brote, píldora y campo', () => {
    for (const [name, value] of [
      ['leaf', '6px 20px 6px 20px'],
      ['leaf-sm', '4px 14px 4px 14px'],
      ['leaf-lg', '8px 30px 8px 30px'],
      ['bud', '50% 50% 50% 8px'],
      ['pill', '999px'],
      ['field', '12px'],
    ]) {
      expect(css, `--radius-${name}`).toContain(`--radius-${name}: ${value};`);
    }
    const components = css.slice(css.indexOf('@layer components'));
    expect(components.match(/border-radius:\s*\d+px/g) ?? []).toEqual([]);
  });

  it('autoalojadas: solo woff2 de @fontsource, latin y latin-ext, con font-display: swap', () => {
    const faces = fonts.match(/@font-face \{[\s\S]*?\n\}/g)!;
    expect(faces.length).toBe(6); // Atkinson 400/600/700 × latin y latin-ext
    for (const c of faces) {
      expect(c).toContain('font-display: swap');
      expect(c).toMatch(/url\('@fontsource\/atkinson-hyperlegible-next\/files\/[\w-]+-(latin|latin-ext)-\d+-(normal|italic)\.woff2'\) format\('woff2'\)/);
      expect(c).toContain('unicode-range');
      expect(c).not.toMatch(/\.woff['")]/);
    }
  });
});
