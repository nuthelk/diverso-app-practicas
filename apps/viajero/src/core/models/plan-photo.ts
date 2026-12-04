/**
 * Fotos de los planes en Storage (bucket público `plan-photos`). El panel sube cada foto dos veces:
 * la principal, `<agency_id>/<uuid>.<ext>` (lado mayor ≤ 1600 px), y una copia liviana para tarjetas,
 * `<agency_id>/<uuid>-640.<ext>` (lado mayor ≤ 640 px), con `<ext>` `webp` o `jpg`. La base guarda
 * solo la principal (`plans.fotos`, `agencias_publicas.portada_url`, `resenas_publicas.plan_foto`):
 * la copia se deduce de su URL.
 */

/** Ruta pública de los objetos del bucket (contrato de Storage). */
const PLAN_PHOTOS_PATH = '/storage/v1/object/public/plan-photos/';
/** Lo que distingue a la copia liviana: va antes de la extensión. */
const CARD_PHOTO_SUFFIX = '-640';
/** Nombre (al menos un carácter) y extensión de la foto al final de la ruta. */
const PHOTO_FILE = /^(.*\/[^/]+)(\.(?:webp|jpg))$/;

/**
 * La URL de la copia liviana (640 px) de la foto de plan [url]: la misma con «-640» antes de la
 * extensión. Solo para las del bucket `plan-photos` en `webp` o `jpg` que no sean ya la copia; la
 * consulta y el fragmento se conservan (la extensión se busca antes de ellos). Cualquier otra URL
 * (las de picsum del seed, otro bucket, una firmada) vuelve igual: no tiene copia.
 */
export function cardPhotoUrl(url: string): string;
export function cardPhotoUrl(url: string | null): string | null;
export function cardPhotoUrl(url: string | null): string | null {
  if (url === null) return null;
  const end = url.search(/[?#]/);
  const path = end === -1 ? url : url.slice(0, end);
  if (!path.includes(PLAN_PHOTOS_PATH)) return url;
  const file = PHOTO_FILE.exec(path);
  if (file === null) return url;
  const name = file[1]!;
  const extension = file[2]!;
  if (name.endsWith(CARD_PHOTO_SUFFIX)) return url;
  return `${name}${CARD_PHOTO_SUFFIX}${extension}${end === -1 ? '' : url.slice(end)}`;
}
