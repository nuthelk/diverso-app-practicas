/**
 * Decodificar y recodificar imágenes en el navegador (createImageBitmap + canvas). Va detrás de una interfaz chica
 * para que las pruebas (jsdom no tiene canvas) usen un codificador falso y la lógica que decide tamaños y formatos se
 * pruebe sin navegador.
 *
 * Recodificar en un canvas descarta los metadatos EXIF del archivo original, incluida la ubicación GPS: es a
 * propósito (una foto publicada no debe decir dónde vive quien la tomó). La orientación EXIF se aplica al decodificar,
 * así que la foto queda derecha aunque se pierda la etiqueta.
 */

export interface Size {
  width: number;
  height: number;
}

export interface ImageFormat {
  type: string;
  /** 0 a 1, como en `canvas.toBlob`. */
  quality: number;
}

/** Una imagen decodificada, ya orientada. `close` libera su memoria (un bitmap de 12 MP ocupa ~48 MB). */
export interface DecodedImage extends Size {
  close(): void;
}

export interface ImageEncoder<Image extends DecodedImage = DecodedImage> {
  /** Lanza si el navegador no sabe leer el archivo (HEIC fuera de Safari, un archivo dañado…). */
  decode(file: Blob): Promise<Image>;
  /**
   * Dibuja la imagen a `size` y la codifica. Devuelve el blob tal como lo entrega el navegador: si no sabe escribir
   * el tipo pedido puede ser otro (PNG), y quien llama lo revisa. null si no hubo lienzo.
   */
  encode(image: Image, size: Size, format: ImageFormat): Promise<Blob | null>;
}

interface CanvasImage extends DecodedImage {
  source: CanvasImageSource;
}

async function decodeWithImageElement(file: Blob): Promise<CanvasImage> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try {
    await img.decode();
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
  // Una <img> ya aplica la orientación EXIF al dibujarse (image-orientation: from-image es el valor por defecto).
  return { width: img.naturalWidth, height: img.naturalHeight, source: img, close: () => URL.revokeObjectURL(url) };
}

export const canvasEncoder: ImageEncoder<CanvasImage> = {
  async decode(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
        return { width: bitmap.width, height: bitmap.height, source: bitmap, close: () => bitmap.close() };
      } catch {
        /* navegadores viejos no aceptan las opciones o el formato: se intenta con una <img> */
      }
    }
    return decodeWithImageElement(file);
  },

  encode(image, { width, height }, { type, quality }) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve(null);
    if (type === 'image/jpeg') {
      // JPEG no tiene transparencia: sin fondo, lo transparente de un PNG quedaría negro.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    // Un solo paso de reducción con suavizado alto (los navegadores filtran bien al reducir); si en algún navegador
    // se viera dentado, el siguiente paso sería reducir a la mitad varias veces antes del último dibujo.
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image.source, 0, 0, width, height);
    return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  },
};
