import { supabase } from '@/shared/api/supabase';
import type { CompressedPhoto } from '../model/photo-compression';
import { PLAN_PHOTOS_BUCKET, ownPhotoPaths, photoPaths } from '../model/photos';

/** Fotos de los planes en el bucket público `plan-photos`, carpeta `<agency_id>/`. */

/** Borrar es limpieza: si falla, queda un archivo huérfano en la carpeta de la agencia y nada más. */
async function removeQuietly(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    await supabase.storage.from(PLAN_PHOTOS_BUCKET).remove(paths);
  } catch {
    /* sin conexión: el archivo queda huérfano; no afecta al plan */
  }
}

/**
 * Sube las dos copias de una foto (principal y tarjeta) con un uuid nuevo y devuelve la URL pública de la principal,
 * que es lo que se guarda en `plans.fotos`. Si una de las dos falla, borra la otra y lanza el error.
 */
export async function uploadPlanPhoto(agencyId: string, photo: CompressedPhoto): Promise<string> {
  const bucket = supabase.storage.from(PLAN_PHOTOS_BUCKET);
  const paths = photoPaths(agencyId, crypto.randomUUID(), photo.extension);
  // Cada nombre es único y nunca se reescribe: el archivo es inmutable y se puede cachear un año.
  const options = { contentType: photo.contentType, cacheControl: '31536000', upsert: false };
  const targets = [
    { path: paths.main, blob: photo.main.blob },
    { path: paths.card, blob: photo.card.blob },
  ];
  const results = await Promise.allSettled(targets.map((t) => bucket.upload(t.path, t.blob, options)));
  const errors = results.map((r) => (r.status === 'rejected' ? r.reason : r.value.error) as unknown);
  const failure = errors.find((e) => e != null);
  if (failure != null) {
    await removeQuietly(targets.filter((_, i) => errors[i] == null).map((t) => t.path));
    throw failure;
  }
  return bucket.getPublicUrl(paths.main).data.publicUrl;
}

/**
 * Borra (si se puede) las dos copias de cada foto que sea de esta agencia en nuestro bucket; las URLs externas o de
 * otra carpeta se ignoran. Nunca lanza.
 */
export async function removePlanPhotos(agencyId: string, urls: string[]): Promise<void> {
  await removeQuietly(urls.flatMap((url) => ownPhotoPaths(url, agencyId) ?? []));
}
