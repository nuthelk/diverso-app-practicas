/**
 * Fotos del plan: el contrato con el Storage y la base (bucket, nombres, tope), la validación previa y las cuentas
 * puras del formulario. La compresión vive en `photo-compression.ts`; la subida, en `api/plan-photos.api.ts`.
 *
 * Cada foto se sube como DOS objetos con el mismo uuid y extensión: la principal `<agency_id>/<uuid>.<ext>` (lado
 * largo ≤ 1600 px) y la copia de tarjeta `<agency_id>/<uuid>-640.<ext>` (lado CORTO ≤ 640 px). `plans.fotos` guarda
 * solo la URL pública de la principal; la de tarjeta se deriva con `cardUrl`.
 */

import { plural } from '@/shared/lib/format';

export const PLAN_PHOTOS_BUCKET = 'plan-photos';
/** Tope de fotos por plan; la base lo impone con un check sobre `plans.fotos`. */
export const MAX_PLAN_PHOTOS = 5;
/** Lado largo de la foto principal, en píxeles. */
export const MAIN_MAX_SIDE = 1600;
/**
 * Lado corto de la copia de tarjeta, en píxeles. Se mide por el lado corto porque las tarjetas de la app son marcos
 * verticales que recortan (cover): en una foto horizontal lo que limita la nitidez es su alto.
 */
export const CARD_MAX_SHORT_SIDE = 640;

const MB = 1024 * 1024;
/** Lo más pesado que se acepta elegir: se optimiza en el navegador antes de subir (el bucket admite 2 MB). */
export const PHOTO_INPUT_MAX_BYTES = 25 * MB;

/** Tipos que se intentan leer. HEIC/HEIF (iPhone) solo se leen donde el navegador sabe decodificarlos (Safari). */
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
/** Algunos navegadores entregan los HEIC sin tipo: se reconocen por la extensión. */
const UNTYPED_EXTENSIONS = /\.(heic|heif)$/i;
/** Para el `accept` del selector de archivos. */
export const PHOTO_INPUT_ACCEPT = [...ACCEPTED_TYPES, '.heic', '.heif'].join(',');

export const PHOTO_LIMIT_MESSAGE = `Un plan puede tener hasta ${MAX_PLAN_PHOTOS} fotos.`;
export const PHOTO_LIMIT_HINT = `Llegaste al máximo de ${MAX_PLAN_PHOTOS} fotos. Quita una para agregar otra.`;
export const PHOTO_DECODE_MESSAGE = 'No pudimos leer esta foto. Expórtala como JPG o PNG e inténtalo de nuevo.';

/** Formato en que se codifica una foto: WebP y, si el navegador no lo sabe escribir, JPEG. Nunca PNG. */
export interface PhotoEncoding {
  type: 'image/webp' | 'image/jpeg';
  quality: number;
  extension: 'webp' | 'jpg';
}

export const WEBP_ENCODING: PhotoEncoding = { type: 'image/webp', quality: 0.8, extension: 'webp' };
export const JPEG_ENCODING: PhotoEncoding = { type: 'image/jpeg', quality: 0.82, extension: 'jpg' };

/** Mensaje en español si el archivo no sirve como foto del plan; null si se puede optimizar y subir. */
export function validatePhotoFile(file: { name: string; type: string; size: number }): string | null {
  const known = ACCEPTED_TYPES.includes(file.type) || (file.type === '' && UNTYPED_EXTENSIONS.test(file.name));
  if (!known) return 'La foto debe ser una imagen JPG, PNG o WebP.';
  if (file.size === 0) return 'El archivo está vacío. Elige otra imagen.';
  if (file.size > PHOTO_INPUT_MAX_BYTES) {
    const mb = (file.size / MB).toFixed(1);
    return `La foto pesa ${mb} MB y el máximo es 25 MB. Elige una imagen más liviana.`;
  }
  return null;
}

export interface Size {
  width: number;
  height: number;
}

function scaled(width: number, height: number, scale: number): Size {
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Medidas de las dos copias de una foto de `width` × `height`: la principal con el lado largo ≤ 1600 px y la de
 * tarjeta con el lado corto ≤ 640 px (una 3:2 horizontal queda en 960 × 640). Nunca se agranda, y la tarjeta nunca
 * supera a la principal (en una panorámica, 640 px de alto la harían más ancha que la principal).
 */
export function variantSizes(width: number, height: number): { main: Size; card: Size } {
  const mainScale = Math.min(1, MAIN_MAX_SIDE / Math.max(width, height));
  const cardScale = Math.min(mainScale, CARD_MAX_SHORT_SIDE / Math.min(width, height));
  return { main: scaled(width, height, mainScale), card: scaled(width, height, cardScale) };
}

/**
 * El navegador codificó en el formato pedido. `canvas.toBlob` no falla cuando no sabe escribir un tipo: entrega un
 * PNG en silencio (Safari con WebP, por ejemplo). Por eso se mira el tipo del blob y no se confía en lo pedido.
 */
export function isEncodedAs(blob: { type: string } | null, encoding: PhotoEncoding): boolean {
  return blob?.type === encoding.type;
}

/** Rutas de los dos objetos de una foto en el bucket. */
export function photoPaths(agencyId: string, id: string, extension: PhotoEncoding['extension']): { main: string; card: string } {
  return { main: `${agencyId}/${id}.${extension}`, card: `${agencyId}/${id}-640.${extension}` };
}

const BUCKET_MARKER = `/storage/v1/object/public/${PLAN_PHOTOS_BUCKET}/`;
/** Una principal en nuestro bucket: termina en `.webp` o `.jpg` y no es ya la copia `-640`. */
const MAIN_FILE = /(?<!-640)\.(webp|jpg)$/;
const OWN_FILE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(webp|jpg)$/;

/**
 * La URL de la copia de tarjeta (640 px) de una foto guardada. Solo las principales de nuestro bucket tienen copia;
 * cualquier otra URL (las de la semilla, por ejemplo) se usa tal cual.
 */
export function cardUrl(url: string): string {
  if (!url.includes(BUCKET_MARKER) || !MAIN_FILE.test(url)) return url;
  return url.replace(MAIN_FILE, '-640.$1');
}

/**
 * Los dos objetos (principal y copia) de una foto, si es nuestra: está en nuestro bucket, en la carpeta de esta
 * agencia y con el nombre que pone el panel. Si no, null: no se borra lo que no se sabe de quién es.
 */
export function ownPhotoPaths(url: string, agencyId: string): string[] | null {
  const i = url.indexOf(BUCKET_MARKER);
  if (i < 0) return null;
  const path = url.slice(i + BUCKET_MARKER.length);
  const folder = agencyId + '/';
  const match = path.startsWith(folder) ? OWN_FILE.exec(path.slice(folder.length)) : null;
  if (!match) return null;
  const { main, card } = photoPaths(agencyId, match[1]!, match[2] as PhotoEncoding['extension']);
  return [main, card];
}

/** Cuántas de las fotos elegidas entran junto a las `current` que ya tiene el plan, y el aviso si no entran todas. */
export function photoSlots(current: number, chosen: number): { accepted: number; notice: string | null } {
  const accepted = Math.min(chosen, Math.max(0, MAX_PLAN_PHOTOS - current));
  if (accepted === chosen) return { accepted, notice: null };
  if (accepted === 0) return { accepted, notice: PHOTO_LIMIT_HINT };
  return {
    accepted,
    notice: `Solo se ${plural(accepted, 'agregó', 'agregaron')} ${accepted} ${plural(accepted, 'foto', 'fotos')}: un plan puede tener hasta ${MAX_PLAN_PHOTOS}.`,
  };
}

/** «3 de 5 fotos». */
export function photoCounter(count: number): string {
  return `${count} de ${MAX_PLAN_PHOTOS} fotos`;
}

/** La pista de la zona «Agregar fotos»: cuántas más caben, o el tope si ya no cabe ninguna. */
export function addPhotosHint(count: number): string {
  const room = MAX_PLAN_PHOTOS - count;
  return room > 0 ? `Arrástralas aquí. Puedes sumar ${room} más.` : PHOTO_LIMIT_HINT;
}

/**
 * Cuántas columnas ocupa la zona de agregar detrás de `count` fotos en una cuadrícula de `columns`: las que quedan
 * libres en la última fila, o una fila entera si esa fila está llena (o no hay fotos).
 */
export function trailingSpan(count: number, columns: number): number {
  return columns - (count % columns);
}

/** La lista con el elemento `from` en la posición `to`; fuera de rango, la misma lista. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}
