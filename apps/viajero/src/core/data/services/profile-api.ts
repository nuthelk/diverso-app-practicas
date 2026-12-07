import type { SupabaseClient } from '@supabase/supabase-js';

import type { Row } from '../../models/row';

/**
 * Bucket PRIVADO de las fotos de perfil (D-f): cada quien escribe solo `<su id>/avatar` (0020) y
 * lee y borra eso y sus fotos de antes de 0020 (`<su id>/<archivo>.<ext>`).
 */
export const PROFILE_PHOTOS_BUCKET = 'profile-photos';

/**
 * `Cache-Control` (`max-age`) con que se guarda cada foto: 0, ninguna caché HTTP la reusa sin
 * preguntar. El avatar se pisa en la MISMA ruta, y Storage manda el Cache-Control del objeto también
 * en `info` (de donde sale la versión, [ProfileApi.photoVersion]); la caché HTTP del teléfono (OkHttp
 * en Android, NSURLCache en iOS) lo respeta. Con 60 s, justo después de pisar el avatar `info` salía
 * de esa caché con la versión VIEJA, la clave de `expo-image` era la de la foto anterior y se veía la
 * anterior (L27, en el dispositivo); con la hora que pone supabase-js por defecto, una hora. No se
 * pierde nada: la imagen la guarda `expo-image` con su propia clave (ruta + versión), cada firma es
 * otra URL (la CDN casi nunca la reusa) y la Smart CDN de la nube no usa este valor (invalida al pisar).
 */
export const PROFILE_PHOTO_CACHE_SECONDS = 0;

/**
 * Columnas de `profiles` que lee la app, NOMBRADAS (no `*`): contra una base sin la migración 0019
 * la consulta falla (42703, la columna no existe) y el perfil de viajero «no se puede leer», así el
 * checkout no bloquea el pago (OK-8, R11); `celular_emergencia` (0030) sigue la misma regla. Con `*` la fila vieja se leería sin los datos y nadie
 * podría pagar, porque guardarlos también fallaría.
 */
export const PROFILE_SELECT =
  'id, rol, nombre, telefono, created_at, fecha_nacimiento, tipo_documento, numero_documento, celular_emergencia, foto_path';

/**
 * Acceso crudo al perfil del viajero: la fila de `profiles` y sus fotos en [PROFILE_PHOTOS_BUCKET].
 * Devuelve filas y LANZA los errores del servidor (como `CatalogApi`); la traducción fila ↔ modelo
 * es de `ProfileRepository` (`Profile.fromMap` y las columnas que escribe).
 */
export interface ProfileApi {
  /** Id del usuario con sesión (de la sesión guardada, sin red); null sin sesión. */
  currentUserId(): Promise<string | null>;
  /** La fila de `profiles` de [userId] ([PROFILE_SELECT]); falla si no existe. */
  profile(userId: string): Promise<Row>;
  /** `update` de [changes] (columnas de la BD) en la fila de [userId]; devuelve la fila guardada. */
  updateProfile(userId: string, changes: Row): Promise<Row>;
  /**
   * Sube [bytes] a [path] dentro del bucket. Sin [overwrite] falla si el objeto ya existe; con
   * `overwrite: true` lo pisa (`upsert`).
   */
  uploadPhoto(path: string, bytes: ArrayBuffer, contentType: string, options?: { overwrite?: boolean }): Promise<void>;
  /** Borra objetos del bucket. */
  removePhotos(paths: string[]): Promise<void>;
  /** URL firmada de [path] que vence en [expiresInSeconds]. */
  signedPhotoUrl(path: string, expiresInSeconds: number): Promise<string>;
  /**
   * Versión actual del objeto [path] (Storage la cambia en cada subida, aunque la ruta sea la misma;
   * sin versión, el ETag); null si no da ninguna. Falla si el objeto no existe. Es un GET que la caché
   * HTTP del teléfono reusa según el Cache-Control del objeto: solo es «actual» porque las fotos se
   * suben con [PROFILE_PHOTO_CACHE_SECONDS] = 0.
   */
  photoVersion(path: string): Promise<string | null>;
}

/**
 * `ProfileApi` sobre Supabase (migraciones 0019 y 0020). Las políticas de la BD hacen el resto: RLS
 * deja leer y editar solo la fila propia sin cambiar el `rol`, los checks y `guard_profile_datos`
 * validan los datos, y el bucket solo acepta subir `<uid>/avatar`, de imagen y de hasta 5 MB. No
 * registra nada: un error de la BD puede traer en su detalle la fila con el documento (R7).
 */
export class ProfileApiSupabase implements ProfileApi {
  private readonly client: SupabaseClient;

  constructor({ client }: { client: SupabaseClient }) {
    this.client = client;
  }

  async currentUserId(): Promise<string | null> {
    // getSession lee la sesión guardada (sin red); equivale a `auth.currentUser?.id`.
    const { data } = await this.client.auth.getSession();
    return data.session?.user.id ?? null;
  }

  async profile(userId: string): Promise<Row> {
    const { data } = await this.client.from('profiles').select(PROFILE_SELECT).eq('id', userId).single().throwOnError();
    return data as Row;
  }

  async updateProfile(userId: string, changes: Row): Promise<Row> {
    // Si RLS oculta la fila, el update no toca nada y `.single()` falla (PGRST116): nunca «éxito» sin guardar.
    const { data } = await this.client
      .from('profiles')
      .update(changes)
      .eq('id', userId)
      .select(PROFILE_SELECT)
      .single()
      .throwOnError();
    return data as Row;
  }

  async uploadPhoto(path: string, bytes: ArrayBuffer, contentType: string, { overwrite = false } = {}): Promise<void> {
    const { error } = await this.photos().upload(path, bytes, {
      contentType,
      upsert: overwrite,
      cacheControl: String(PROFILE_PHOTO_CACHE_SECONDS),
    });
    if (error) throw error;
  }

  async removePhotos(paths: string[]): Promise<void> {
    const { error } = await this.photos().remove(paths);
    if (error) throw error;
  }

  async signedPhotoUrl(path: string, expiresInSeconds: number): Promise<string> {
    const { data, error } = await this.photos().createSignedUrl(path, expiresInSeconds);
    if (error) throw error;
    return data.signedUrl;
  }

  async photoVersion(path: string): Promise<string | null> {
    const { data, error } = await this.photos().info(path);
    if (error) throw error;
    return data.version || data.etag || null;
  }

  private photos() {
    return this.client.storage.from(PROFILE_PHOTOS_BUCKET);
  }
}
