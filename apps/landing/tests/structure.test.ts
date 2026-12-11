import { describe, expect, it } from 'vitest';

// Todo el TypeScript de src/ como texto. `*.client.ts` corre en el navegador y `config/site.ts` solo son constantes;
// lo demás es lógica pura y no puede tocar el DOM ni el navegador.
const sources = import.meta.glob<string>('/src/**/*.ts', { query: '?raw', import: 'default', eager: true });
const pureFiles = Object.keys(sources)
  .filter((path) => !path.endsWith('.client.ts') && path !== '/src/config/site.ts')
  .sort();

const BROWSER_APIS = /\b(document|window|matchMedia|navigator)\b/;

/** Quita comentarios de bloque y de línea para mirar solo el código. */
const withoutComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('estructura de src/', () => {
  it('encuentra archivos TypeScript puros que revisar', () => {
    expect(pureFiles.length).toBeGreaterThan(5);
  });

  it.each(pureFiles)('%s no usa document, window, matchMedia ni navigator', (path) => {
    expect(withoutComments(sources[path]!)).not.toMatch(BROWSER_APIS);
  });
});
