import { describe, expect, it } from 'vitest';

// Se leen los `.tsx` de la feature: pantallas y componentes.
// Planes usa solo la escala y los radios de app.css: nada de tamaños o radios sueltos, serif ni emojis. Los recuadros
// punteados (la tarjeta «Crear un plan» y la zona de fotos) son parte del rediseño.
const sources = import.meta.glob('/src/features/plans/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;

const paths = Object.keys(sources);

describe('Planes · sistema de diseño', () => {
  it('encuentra las pantallas y componentes de la feature', () => {
    expect(paths.length).toBeGreaterThanOrEqual(12);
  });

  it.each([
    ['tamaños de letra sueltos', /text-\[\d/],
    ['radios sueltos', /rounded-\[|rounded-full|rounded-(sm|md|lg|xl|2xl|3xl)\b/],
    ['la serif de títulos', /font-titulo/],
    ['emojis', /\p{Extended_Pictographic}/u],
  ])('ningún archivo usa %s', (_name, pattern) => {
    const offenders = paths.filter((r) => pattern.test(sources[r]));
    expect(offenders).toEqual([]);
  });
});
