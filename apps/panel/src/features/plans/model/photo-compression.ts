/**
 * Optimizar una foto del plan antes de subirla: el archivo más liviano sin pérdida visible. Se decodifica (respetando
 * la orientación EXIF), se reduce a 1600 px de lado largo (principal) y a 640 px de lado corto (tarjeta) sin agrandar
 * nunca (`variantSizes`), y se codifica en WebP al 0.8; si el navegador no sabe escribir WebP, las dos copias van en
 * JPEG al 0.82. Nunca se sube PNG. Recodificar descarta el EXIF del original (incluida la ubicación GPS): es
 * intencional.
 */

import type { DecodedImage, ImageEncoder } from '@/shared/lib/image-encoder';
import {
  JPEG_ENCODING,
  PHOTO_DECODE_MESSAGE,
  WEBP_ENCODING,
  isEncodedAs,
  variantSizes,
  type PhotoEncoding,
  type Size,
} from './photos';

export interface PhotoVariant {
  blob: Blob;
  width: number;
  height: number;
}

/** Las dos copias de una foto, en el mismo formato (comparten extensión en el bucket). */
export interface CompressedPhoto {
  extension: PhotoEncoding['extension'];
  contentType: PhotoEncoding['type'];
  main: PhotoVariant;
  card: PhotoVariant;
}

const ENCODE_FAILED_MESSAGE = 'Tu navegador no pudo optimizar esta foto. Prueba con otro navegador.';

async function decode<Image extends DecodedImage>(file: Blob, encoder: ImageEncoder<Image>): Promise<Image> {
  let image: Image;
  try {
    image = await encoder.decode(file);
  } catch {
    throw new Error(PHOTO_DECODE_MESSAGE);
  }
  if (image.width > 0 && image.height > 0) return image;
  image.close();
  throw new Error(PHOTO_DECODE_MESSAGE);
}

export async function compressPhoto<Image extends DecodedImage>(file: Blob, encoder: ImageEncoder<Image>): Promise<CompressedPhoto> {
  const image = await decode(file, encoder);
  try {
    const { main: mainSize, card: cardSize } = variantSizes(image.width, image.height);
    const encode = (size: Size, { type, quality }: PhotoEncoding) => encoder.encode(image, size, { type, quality });

    let encoding = WEBP_ENCODING;
    let main = await encode(mainSize, encoding);
    if (!isEncodedAs(main, encoding)) {
      encoding = JPEG_ENCODING;
      main = await encode(mainSize, encoding);
    }
    const card = isEncodedAs(main, encoding) ? await encode(cardSize, encoding) : null;
    if (!main || !card || !isEncodedAs(main, encoding) || !isEncodedAs(card, encoding)) {
      throw new Error(ENCODE_FAILED_MESSAGE);
    }
    return {
      extension: encoding.extension,
      contentType: encoding.type,
      main: { blob: main, ...mainSize },
      card: { blob: card, ...cardSize },
    };
  } finally {
    image.close();
  }
}
