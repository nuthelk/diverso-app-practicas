import { describe, expect, it } from 'vitest';
import {
  CARD_MAX_SHORT_SIDE,
  isEncodedAs,
  JPEG_ENCODING,
  MAIN_MAX_SIDE,
  MAX_PLAN_PHOTOS,
  PHOTO_LIMIT_HINT,
  PHOTO_LIMIT_MESSAGE,
  PLAN_PHOTOS_BUCKET,
  WEBP_ENCODING,
  addPhotosHint,
  cardUrl,
  moveItem,
  ownPhotoPaths,
  photoCounter,
  photoPaths,
  photoSlots,
  trailingSpan,
  validatePhotoFile,
  variantSizes,
} from '@/features/plans/model/photos';

const MB = 1024 * 1024;
const ID = '0b9f3c1e-6a4d-4c2b-9f1e-2d3c4b5a6f70';
const PUBLIC = 'http://127.0.0.1:54331/storage/v1/object/public';
const ours = (path: string) => `${PUBLIC}/plan-photos/${path}`;

describe('fotos del plan · el contrato', () => {
  it('bucket, tope de fotos y tamaños de las dos copias', () => {
    expect(PLAN_PHOTOS_BUCKET).toBe('plan-photos');
    expect(MAX_PLAN_PHOTOS).toBe(5);
    expect(MAIN_MAX_SIDE).toBe(1600); // lado largo de la principal
    expect(CARD_MAX_SHORT_SIDE).toBe(640); // lado corto de la copia de tarjeta
    expect(PHOTO_LIMIT_MESSAGE).toBe('Un plan puede tener hasta 5 fotos.');
  });

  it('se codifica en WebP al 0.8 y, si el navegador no puede, en JPEG al 0.82', () => {
    expect(WEBP_ENCODING).toEqual({ type: 'image/webp', quality: 0.8, extension: 'webp' });
    expect(JPEG_ENCODING).toEqual({ type: 'image/jpeg', quality: 0.82, extension: 'jpg' });
  });
});

describe('validatePhotoFile', () => {
  const file = (type: string, size = 3 * MB, name = 'foto.jpg') => ({ name, type, size });

  it.each(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])('acepta %s', (type) => {
    expect(validatePhotoFile(file(type))).toBeNull();
  });

  it.each(['IMG_0001.HEIC', 'foto.heif'])('acepta %s aunque el navegador no le ponga tipo', (name) => {
    expect(validatePhotoFile(file('', 3 * MB, name))).toBeNull();
  });

  it.each(['image/gif', 'image/svg+xml', 'application/pdf', ''])('rechaza el tipo %j', (type) => {
    expect(validatePhotoFile(file(type, 3 * MB, 'archivo'))).toBe('La foto debe ser una imagen JPG, PNG o WebP.');
  });

  it('rechaza un archivo vacío', () => {
    expect(validatePhotoFile(file('image/jpeg', 0))).toBe('El archivo está vacío. Elige otra imagen.');
  });

  it('acepta hasta 25 MB (se optimiza antes de subir) y rechaza un byte más con el peso real', () => {
    expect(validatePhotoFile(file('image/jpeg', 25 * MB))).toBeNull();
    expect(validatePhotoFile(file('image/jpeg', 25 * MB + 1))).toBe(
      'La foto pesa 25.0 MB y el máximo es 25 MB. Elige una imagen más liviana.',
    );
    expect(validatePhotoFile(file('image/png', 31.26 * MB))).toBe(
      'La foto pesa 31.3 MB y el máximo es 25 MB. Elige una imagen más liviana.',
    );
  });

  it('el tipo se revisa antes que el peso', () => {
    expect(validatePhotoFile(file('image/gif', 40 * MB, 'a.gif'))).toBe('La foto debe ser una imagen JPG, PNG o WebP.');
  });
});

describe('variantSizes (tamaño de cada copia)', () => {
  it('la principal mide 1600 px por su lado largo; la tarjeta, 640 px por su lado corto', () => {
    expect(variantSizes(6000, 4000)).toEqual({ main: { width: 1600, height: 1067 }, card: { width: 960, height: 640 } });
    expect(variantSizes(4000, 6000)).toEqual({ main: { width: 1067, height: 1600 }, card: { width: 640, height: 960 } });
    expect(variantSizes(1200, 1200)).toEqual({ main: { width: 1200, height: 1200 }, card: { width: 640, height: 640 } });
  });

  it('redondea al píxel', () => {
    expect(variantSizes(4032, 3024)).toEqual({ main: { width: 1600, height: 1200 }, card: { width: 853, height: 640 } });
  });

  it('nunca agranda una foto pequeña', () => {
    expect(variantSizes(900, 600)).toEqual({ main: { width: 900, height: 600 }, card: { width: 900, height: 600 } });
    expect(variantSizes(1600, 900)).toEqual({ main: { width: 1600, height: 900 }, card: { width: 1138, height: 640 } });
  });

  it('en una panorámica la tarjeta nunca supera a la principal', () => {
    expect(variantSizes(4000, 1000)).toEqual({ main: { width: 1600, height: 400 }, card: { width: 1600, height: 400 } });
  });

  it('una franja muy delgada conserva al menos 1 px', () => {
    expect(variantSizes(10000, 2)).toEqual({ main: { width: 1600, height: 1 }, card: { width: 1600, height: 1 } });
  });
});

describe('isEncodedAs (¿el navegador respetó el formato pedido?)', () => {
  it('sí, si el blob trae el tipo pedido', () => {
    expect(isEncodedAs({ type: 'image/webp' }, WEBP_ENCODING)).toBe(true);
    expect(isEncodedAs({ type: 'image/jpeg' }, JPEG_ENCODING)).toBe(true);
  });

  it('no, si devolvió PNG en silencio (toBlob sin soporte del tipo) o nada', () => {
    expect(isEncodedAs({ type: 'image/png' }, WEBP_ENCODING)).toBe(false);
    expect(isEncodedAs(null, WEBP_ENCODING)).toBe(false);
  });
});

describe('photoPaths', () => {
  it('foto principal y copia de tarjeta con el mismo id y extensión, en la carpeta de la agencia', () => {
    expect(photoPaths('ag-1', ID, 'webp')).toEqual({ main: `ag-1/${ID}.webp`, card: `ag-1/${ID}-640.webp` });
    expect(photoPaths('ag-1', ID, 'jpg')).toEqual({ main: `ag-1/${ID}.jpg`, card: `ag-1/${ID}-640.jpg` });
  });
});

describe('cardUrl (la copia de 640 px de una foto guardada)', () => {
  it('inserta -640 antes de la extensión en nuestras fotos', () => {
    expect(cardUrl(ours(`ag-1/${ID}.webp`))).toBe(ours(`ag-1/${ID}-640.webp`));
    expect(cardUrl(ours(`ag-1/${ID}.jpg`))).toBe(ours(`ag-1/${ID}-640.jpg`));
  });

  it('una URL que ya es la copia de tarjeta queda igual', () => {
    expect(cardUrl(ours(`ag-1/${ID}-640.webp`))).toBe(ours(`ag-1/${ID}-640.webp`));
  });

  it.each([
    'https://picsum.photos/seed/guatape/1200/800',
    'https://picsum.photos/id/10/800.jpg',
    `${PUBLIC}/agency-logos/ag-1/logo-abc.webp`,
    ours('ag-1/vieja.png'),
    ours(`ag-1/${ID}.jpeg`),
    ours(`ag-1/${ID}.webp?v=2`),
  ])('cualquier otra URL se usa tal cual: %s', (url) => {
    expect(cardUrl(url)).toBe(url);
  });
});

describe('ownPhotoPaths (qué objetos se pueden borrar)', () => {
  it('nuestra foto en la carpeta de la agencia: la principal y su copia', () => {
    expect(ownPhotoPaths(ours(`ag-1/${ID}.webp`), 'ag-1')).toEqual([`ag-1/${ID}.webp`, `ag-1/${ID}-640.webp`]);
    expect(ownPhotoPaths(ours(`ag-1/${ID}.jpg`), 'ag-1')).toEqual([`ag-1/${ID}.jpg`, `ag-1/${ID}-640.jpg`]);
  });

  it.each([
    ['de otra agencia', ours(`ag-2/${ID}.webp`)],
    ['externa (semilla)', 'https://picsum.photos/seed/guatape/1200/800'],
    ['de otro bucket', `${PUBLIC}/agency-logos/ag-1/${ID}.webp`],
    ['con otro nombre', ours('ag-1/portada.webp')],
    ['en una subcarpeta', ours(`ag-1/x/${ID}.webp`)],
    ['que ya es la copia de tarjeta', ours(`ag-1/${ID}-640.webp`)],
  ])('una URL %s no se toca', (_case, url) => {
    expect(ownPhotoPaths(url, 'ag-1')).toBeNull();
  });
});

describe('photoSlots (cuántas de las elegidas caben)', () => {
  it('entran todas si hay lugar', () => {
    expect(photoSlots(1, 3)).toEqual({ accepted: 3, notice: null });
    expect(photoSlots(0, 5)).toEqual({ accepted: 5, notice: null });
  });

  it('si son más que los lugares libres entran las primeras y lo dice', () => {
    expect(photoSlots(2, 6)).toEqual({ accepted: 3, notice: 'Solo se agregaron 3 fotos: un plan puede tener hasta 5.' });
    expect(photoSlots(4, 2)).toEqual({ accepted: 1, notice: 'Solo se agregó 1 foto: un plan puede tener hasta 5.' });
  });

  it('sin lugares no entra ninguna y dice qué hacer', () => {
    expect(photoSlots(5, 1)).toEqual({ accepted: 0, notice: PHOTO_LIMIT_HINT });
    expect(photoSlots(7, 2)).toEqual({ accepted: 0, notice: PHOTO_LIMIT_HINT });
    expect(PHOTO_LIMIT_HINT).toBe('Llegaste al máximo de 5 fotos. Quita una para agregar otra.');
  });
});

describe('photoCounter', () => {
  it('cuenta sobre el tope', () => {
    expect(photoCounter(0)).toBe('0 de 5 fotos');
    expect(photoCounter(3)).toBe('3 de 5 fotos');
  });
});

describe('addPhotosHint (la pista de «Agregar fotos»)', () => {
  it('cuántas más caben, o el tope si ya no cabe ninguna', () => {
    expect(addPhotosHint(0)).toBe('Arrástralas aquí. Puedes sumar 5 más.');
    expect(addPhotosHint(4)).toBe('Arrástralas aquí. Puedes sumar 1 más.');
    expect(addPhotosHint(5)).toBe(PHOTO_LIMIT_HINT);
  });
});

describe('trailingSpan (las columnas libres de la última fila, para la zona de agregar)', () => {
  it.each([
    [0, 5, 5],
    [1, 5, 4],
    [4, 5, 1],
    [5, 5, 5],
    [2, 3, 1],
    [3, 3, 3],
    [1, 2, 1],
  ])('%i fotos en %i columnas → ocupa %i', (count, columns, span) => {
    expect(trailingSpan(count, columns)).toBe(span);
  });
});

describe('moveItem', () => {
  const list = ['a', 'b', 'c', 'd'];

  it('mueve un elemento a otra posición sin tocar la lista original', () => {
    expect(moveItem(list, 2, 0)).toEqual(['c', 'a', 'b', 'd']);
    expect(moveItem(list, 0, 1)).toEqual(['b', 'a', 'c', 'd']);
    expect(moveItem(list, 1, 3)).toEqual(['a', 'c', 'd', 'b']);
    expect(list).toEqual(['a', 'b', 'c', 'd']);
  });

  it('fuera de rango devuelve la misma lista', () => {
    expect(moveItem(list, 0, -1)).toBe(list);
    expect(moveItem(list, 3, 4)).toBe(list);
    expect(moveItem(list, 1, 1)).toBe(list);
  });
});
