import { describe, expect, it } from 'vitest';

// Regla de la landing: promociona la app y nunca habla de reembolsos ni de cancelar. Se revisa todo lo que escribe `src/`.
const sources = import.meta.glob<string>('/src/**/*.{astro,ts}', { query: '?raw', import: 'default', eager: true });

const FORBIDDEN = /reembols|cancel|devoluci[oó]n|refund/i;

describe('textos de la página', () => {
  it('encuentra los archivos que revisar', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(15);
  });

  it.each(Object.keys(sources).sort())('%s no habla de reembolsos ni de cancelaciones', (path) => {
    expect(sources[path]).not.toMatch(FORBIDDEN);
  });

  it('avisa exactamente dos veces que los pagos aún no son reales: en la descarga y en las preguntas', () => {
    const mentions = Object.entries(sources).flatMap(([path, source]) =>
      [...source.matchAll(/no (?:se )?cobran? dinero real/g)].map(() => path),
    );
    expect(mentions.sort()).toEqual(['/src/sections/download/Download.astro', '/src/sections/faq/Faq.astro']);
  });
});
