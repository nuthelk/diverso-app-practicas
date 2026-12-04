import { describe, expect, it } from 'vitest';
import { compressPhoto } from '@/features/plans/model/photo-compression';
import { PHOTO_DECODE_MESSAGE } from '@/features/plans/model/photos';
import type { DecodedImage, ImageEncoder, ImageFormat, Size } from '@/shared/lib/image-encoder';

/**
 * Codificador falso (jsdom no tiene canvas): decodifica a las medidas pedidas, registra cada codificación y devuelve
 * un blob del tipo que «soporta» (si no soporta el pedido, devuelve PNG, como `canvas.toBlob`).
 */
function fakeEncoder({
  width = 4000,
  height = 3000,
  supported = ['image/webp', 'image/jpeg'],
  decodeFails = false,
}: { width?: number; height?: number; supported?: string[]; decodeFails?: boolean } = {}) {
  const calls: { size: Size; format: ImageFormat }[] = [];
  let closed = 0;
  const encoder: ImageEncoder = {
    decode: async (): Promise<DecodedImage> => {
      if (decodeFails) throw new DOMException('The source image cannot be decoded.', 'InvalidStateError');
      return { width, height, close: () => void closed++ };
    },
    encode: async (_image, size, format) => {
      calls.push({ size, format });
      const type = supported.includes(format.type) ? format.type : 'image/png';
      return new Blob([new Uint8Array(size.width)], { type });
    },
  };
  return { encoder, calls, closed: () => closed };
}

const photo = new File([new Uint8Array(10)], 'IMG_0001.jpg', { type: 'image/jpeg' });

describe('compressPhoto', () => {
  it('hace la principal (1600 px de lado largo) y la copia de tarjeta (640 px de lado corto) en WebP al 0.8', async () => {
    const { encoder, calls, closed } = fakeEncoder();
    const result = await compressPhoto(photo, encoder);

    expect(calls).toEqual([
      { size: { width: 1600, height: 1200 }, format: { type: 'image/webp', quality: 0.8 } },
      { size: { width: 853, height: 640 }, format: { type: 'image/webp', quality: 0.8 } },
    ]);
    expect([result.main.width, result.main.height]).toEqual([1600, 1200]);
    expect([result.card.width, result.card.height]).toEqual([853, 640]);
    expect(result.extension).toBe('webp');
    expect(result.contentType).toBe('image/webp');
    expect(result.main.blob.type).toBe('image/webp');
    expect(result.card.blob.type).toBe('image/webp');
    expect(closed()).toBe(1); // libera la imagen decodificada
  });

  it('una foto vertical: la principal por su lado largo, la tarjeta por su lado corto', async () => {
    const { encoder, calls } = fakeEncoder({ width: 3024, height: 4032 });
    await compressPhoto(photo, encoder);
    expect(calls.map((c) => c.size)).toEqual([
      { width: 1200, height: 1600 },
      { width: 640, height: 853 },
    ]);
  });

  it('nunca agranda: una foto pequeña conserva su tamaño en las dos copias', async () => {
    const { encoder, calls } = fakeEncoder({ width: 900, height: 600 });
    await compressPhoto(photo, encoder);
    expect(calls.map((c) => c.size)).toEqual([
      { width: 900, height: 600 },
      { width: 900, height: 600 },
    ]);
  });

  it('si el navegador devuelve PNG en vez de WebP, codifica las dos copias en JPEG al 0.82 (nunca sube PNG)', async () => {
    const { encoder, calls } = fakeEncoder({ supported: ['image/jpeg'] });
    const result = await compressPhoto(photo, encoder);

    expect(calls.map((c) => c.format)).toEqual([
      { type: 'image/webp', quality: 0.8 },
      { type: 'image/jpeg', quality: 0.82 },
      { type: 'image/jpeg', quality: 0.82 },
    ]);
    expect(result.extension).toBe('jpg');
    expect(result.contentType).toBe('image/jpeg');
    expect(result.main.blob.type).toBe('image/jpeg');
    expect(result.card.blob.type).toBe('image/jpeg');
  });

  it('si tampoco puede JPEG, falla con un mensaje claro y libera la imagen', async () => {
    const { encoder, closed } = fakeEncoder({ supported: [] });
    await expect(compressPhoto(photo, encoder)).rejects.toThrow(
      'Tu navegador no pudo optimizar esta foto. Prueba con otro navegador.',
    );
    expect(closed()).toBe(1);
  });

  it('una foto que el navegador no sabe leer (HEIC en Chrome) pide exportarla como JPG o PNG', async () => {
    const { encoder, calls } = fakeEncoder({ decodeFails: true });
    await expect(compressPhoto(photo, encoder)).rejects.toThrow(PHOTO_DECODE_MESSAGE);
    expect(PHOTO_DECODE_MESSAGE).toBe('No pudimos leer esta foto. Expórtala como JPG o PNG e inténtalo de nuevo.');
    expect(calls).toEqual([]);
  });

  it('una imagen decodificada sin medidas también se trata como ilegible', async () => {
    const { encoder, closed } = fakeEncoder({ width: 0, height: 0 });
    await expect(compressPhoto(photo, encoder)).rejects.toThrow(PHOTO_DECODE_MESSAGE);
    expect(closed()).toBe(1);
  });
});
