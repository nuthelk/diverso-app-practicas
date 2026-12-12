import { describe, expect, it } from 'vitest';
import { PHOTO_CREDITS, SCREEN_PHOTO_CREDITS } from '@/lib/photo-credits';

const photoFiles = Object.keys(import.meta.glob('/src/assets/photos/*.jpg')).map((path) =>
  path.replace(/^.*\//, '').replace(/\.jpg$/, ''),
);
const credits = [
  ...Object.entries(PHOTO_CREDITS),
  ...SCREEN_PHOTO_CREDITS.map((credit) => [`captura: ${credit.subject}`, credit] as const),
];

describe('créditos de las fotos', () => {
  it('hay un crédito por cada foto de src/assets/photos, y ninguno de más', () => {
    expect(Object.keys(PHOTO_CREDITS).sort()).toEqual([...photoFiles].sort());
  });

  it.each(credits)('%s trae lugar, autor, licencia y enlaces (CC exige atribución visible)', (_name, credit) => {
    expect(credit.subject).not.toBe('');
    expect(credit.author).not.toBe('');
    expect(credit.license).toMatch(/^CC BY(-SA)? \d\.\d$/);
    expect(credit.licenseUrl).toMatch(/^https:\/\/creativecommons\.org\/licenses\/by(-sa)?\/\d\.\d\/?$/);
    expect(credit.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  });

  it('acredita también las fotos que solo se ven dentro de las capturas de la app', () => {
    expect(SCREEN_PHOTO_CREDITS.map(({ subject }) => subject).sort()).toEqual(['Jericó', 'Plazuela de la Chinca, Santa Fe de Antioquia']);
  });

  it('la licencia y su enlace dicen la misma versión', () => {
    for (const [, { license, licenseUrl }] of credits) {
      const [, kind, version] = license.match(/^CC (BY(?:-SA)?) (\d\.\d)$/)!;
      expect(licenseUrl).toContain(`/licenses/${kind!.toLowerCase()}/${version}`);
    }
  });
});
