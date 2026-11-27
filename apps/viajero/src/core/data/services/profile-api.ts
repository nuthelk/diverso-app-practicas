import type { Row } from '../../models/row';

/** Bucket PRIVADO de las fotos de perfil (D-f): cada quien lee y escribe solo `<su id>/…`. */
export const PROFILE_PHOTOS_BUCKET = 'profile-photos';

/**
 * Acceso crudo al perfil del viajero: la fila de `profiles` y sus fotos en [PROFILE_PHOTOS_BUCKET].
 * Devuelve filas y LANZA los errores del servidor (como `CatalogApi`). La implementación sobre
 * Supabase (`ProfileApiSupabase`) llega con la migración 0019 en T19; hasta entonces la app usa un
 * adaptador provisional (`src/composition/provisional-profile-api.ts`).
 */
export interface ProfileApi {
  /** Id del usuario con sesión (de la sesión guardada, sin red); null sin sesión. */
  currentUserId(): Promise<string | null>;
  /** La fila de `profiles` de [userId] (todas sus columnas); falla si no existe. */
  profile(userId: string): Promise<Row>;
  /** `update` de [changes] (columnas de la BD) en la fila de [userId]; devuelve la fila guardada. */
  updateProfile(userId: string, changes: Row): Promise<Row>;
  /** Sube [bytes] a [path] dentro del bucket. */
  uploadPhoto(path: string, bytes: ArrayBuffer, contentType: string): Promise<void>;
  /** Borra objetos del bucket. */
  removePhotos(paths: string[]): Promise<void>;
  /** URL firmada de [path] que vence en [expiresInSeconds]. */
  signedPhotoUrl(path: string, expiresInSeconds: number): Promise<string>;
}
