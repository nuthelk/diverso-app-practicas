import { cardPhotoUrl } from '@/core';

/**
 * La copia liviana de una foto de plan (`<uuid>-640.<ext>`, lado mayor ≤ 640 px) que el panel sube
 * junto a la principal (`<uuid>.<ext>`, ≤ 1600 px). La base guarda solo la principal: la copia se
 * deduce de su URL, y solo de las del bucket `plan-photos`.
 */

const BUCKET = 'https://demo.supabase.co/storage/v1/object/public/plan-photos';

describe('cardPhotoUrl', () => {
  test.each([
    ['webp', `${BUCKET}/ag-1/6f1c8f2e.webp`, `${BUCKET}/ag-1/6f1c8f2e-640.webp`],
    ['jpg', `${BUCKET}/ag-1/6f1c8f2e.jpg`, `${BUCKET}/ag-1/6f1c8f2e-640.jpg`],
  ])('foto del bucket en %s: agrega «-640» antes de la extensión', (_ext, main, card) => {
    expect(cardPhotoUrl(main)).toBe(card);
  });

  test('si ya es la copia (-640) queda igual', () => {
    expect(cardPhotoUrl(`${BUCKET}/ag-1/6f1c8f2e-640.webp`)).toBe(`${BUCKET}/ag-1/6f1c8f2e-640.webp`);
    expect(cardPhotoUrl(`${BUCKET}/ag-1/6f1c8f2e-640.jpg`)).toBe(`${BUCKET}/ag-1/6f1c8f2e-640.jpg`);
  });

  test('conserva la consulta y el fragmento, y busca la extensión antes de ellos', () => {
    expect(cardPhotoUrl(`${BUCKET}/ag-1/6f1c8f2e.webp?v=2`)).toBe(`${BUCKET}/ag-1/6f1c8f2e-640.webp?v=2`);
    expect(cardPhotoUrl(`${BUCKET}/ag-1/6f1c8f2e.jpg#portada`)).toBe(`${BUCKET}/ag-1/6f1c8f2e-640.jpg#portada`);
    expect(cardPhotoUrl(`${BUCKET}/ag-1/6f1c8f2e.webp?a=1#b`)).toBe(`${BUCKET}/ag-1/6f1c8f2e-640.webp?a=1#b`);
    // La extensión que cuenta es la de la ruta, no una que aparezca en la consulta.
    expect(cardPhotoUrl(`${BUCKET}/ag-1/6f1c8f2e?descarga=foto.jpg`)).toBe(`${BUCKET}/ag-1/6f1c8f2e?descarga=foto.jpg`);
    // Ni la copia con consulta se duplica.
    expect(cardPhotoUrl(`${BUCKET}/ag-1/6f1c8f2e-640.webp?v=2`)).toBe(`${BUCKET}/ag-1/6f1c8f2e-640.webp?v=2`);
  });

  test.each([
    ['picsum del seed', 'https://picsum.photos/seed/guatape/800/600'],
    ['otro host con .jpg', 'https://fotos.test/penol.jpg'],
    ['otro bucket', 'https://demo.supabase.co/storage/v1/object/public/avatars/ag-1/logo.webp'],
    ['URL firmada (no pública)', 'https://demo.supabase.co/storage/v1/object/sign/plan-photos/ag-1/6f1c8f2e.webp?token=abc'],
    ['la ruta del bucket solo en la consulta', 'https://fotos.test/x.jpg?de=/storage/v1/object/public/plan-photos/ag-1/a.jpg'],
    ['otra extensión', `${BUCKET}/ag-1/6f1c8f2e.png`],
    ['jpeg (el panel no lo usa)', `${BUCKET}/ag-1/6f1c8f2e.jpeg`],
    ['mayúsculas (el panel no las usa)', `${BUCKET}/ag-1/6f1c8f2e.WEBP`],
    ['sin nombre antes de la extensión', `${BUCKET}/ag-1/.webp`],
  ])('%s: queda igual', (_n, url) => {
    expect(cardPhotoUrl(url)).toBe(url);
  });

  test('null y vacío quedan igual', () => {
    expect(cardPhotoUrl(null)).toBeNull();
    expect(cardPhotoUrl('')).toBe('');
  });
});
