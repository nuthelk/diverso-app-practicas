import { afterEach, describe, expect, it, vi } from 'vitest';
import { canvasEncoder } from '@/shared/lib/image-encoder';

/**
 * jsdom no dibuja ni decodifica imágenes: estas pruebas solo fijan cómo se le pide el trabajo al navegador
 * (orientación EXIF, suavizado alto, fondo blanco en JPEG, tipo y calidad de `toBlob`). La calidad real se mira en un
 * navegador.
 */

const file = new File([new Uint8Array(10)], 'foto.jpg', { type: 'image/jpeg' });

// jsdom no trae estas APIs: cada prueba las reemplaza (el entorno es propio de este archivo).

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('canvasEncoder.decode', () => {
  it('decodifica con createImageBitmap respetando la orientación EXIF y libera el bitmap al cerrar', async () => {
    const close = vi.fn();
    const createImageBitmap = vi.fn(async () => ({ width: 3024, height: 4032, close }));
    vi.stubGlobal('createImageBitmap', createImageBitmap);

    const image = await canvasEncoder.decode(file);

    expect(createImageBitmap).toHaveBeenCalledWith(file, { imageOrientation: 'from-image' });
    expect([image.width, image.height]).toEqual([3024, 4032]);
    image.close();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('si createImageBitmap falla, prueba con una <img> y libera su URL temporal al cerrar', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => Promise.reject(new Error('no soportado'))));
    const createObjectURL = (URL.createObjectURL = vi.fn(() => 'blob:foto'));
    const revokeObjectURL = (URL.revokeObjectURL = vi.fn());
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(600);
    HTMLImageElement.prototype.decode = vi.fn(async () => {});

    const image = await canvasEncoder.decode(file);

    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect([image.width, image.height]).toEqual([800, 600]);
    image.close();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:foto');
  });

  it('si tampoco la <img> la puede leer, lanza y no deja la URL temporal', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => Promise.reject(new Error('no soportado'))));
    URL.createObjectURL = vi.fn(() => 'blob:heic');
    const revokeObjectURL = (URL.revokeObjectURL = vi.fn());
    HTMLImageElement.prototype.decode = vi.fn(async () => Promise.reject(new DOMException('decode', 'EncodingError')));

    await expect(canvasEncoder.decode(file)).rejects.toThrow();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:heic');
  });
});

describe('canvasEncoder.encode', () => {
  function fakeCanvas() {
    const ctx = {
      imageSmoothingEnabled: false,
      imageSmoothingQuality: 'low',
      fillStyle: '',
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const toBlob = vi
      .spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementation(function (this: HTMLCanvasElement, callback, type) {
        callback(new Blob([`${this.width}x${this.height}`], { type }));
      });
    return { ctx, toBlob };
  }

  const bitmap = { width: 4000, height: 3000, close: vi.fn() };

  async function decoded() {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap));
    return canvasEncoder.decode(file);
  }

  it('dibuja a la medida pedida con suavizado alto y pide el tipo y la calidad', async () => {
    const { ctx, toBlob } = fakeCanvas();
    const blob = await canvasEncoder.encode(await decoded(), { width: 1600, height: 1200 }, { type: 'image/webp', quality: 0.8 });

    expect(ctx.imageSmoothingEnabled).toBe(true);
    expect(ctx.imageSmoothingQuality).toBe('high');
    expect(ctx.drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 1600, 1200);
    expect(ctx.fillRect).not.toHaveBeenCalled(); // WebP conserva la transparencia
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.8);
    expect(blob?.type).toBe('image/webp');
    expect(await blob?.text()).toBe('1600x1200');
  });

  it('en JPEG pinta un fondo blanco antes (un PNG transparente no queda negro)', async () => {
    const { ctx } = fakeCanvas();
    await canvasEncoder.encode(await decoded(), { width: 640, height: 480 }, { type: 'image/jpeg', quality: 0.82 });
    expect(ctx.fillStyle).toBe('#ffffff');
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 640, 480);
    expect(ctx.fillRect.mock.invocationCallOrder[0]).toBeLessThan(ctx.drawImage.mock.invocationCallOrder[0]!);
  });

  it('sin contexto 2D (sin memoria para el lienzo) devuelve null', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const blob = await canvasEncoder.encode(await decoded(), { width: 640, height: 480 }, { type: 'image/webp', quality: 0.8 });
    expect(blob).toBeNull();
  });
});
