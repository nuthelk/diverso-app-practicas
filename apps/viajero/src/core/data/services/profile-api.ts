import type { SupabaseClient } from '@supabase/supabase-js';

import type { Row } from '../../models/row';

/** Bucket PRIVADO de las fotos de perfil (D-f): cada quien lee y escribe solo `<su id>/…`. */
export const PROFILE_PHOTOS_BUCKET = 'profile-photos';

/**
 * Columnas de `profiles` que lee la app, NOMBRADAS (no `*`): contra una base sin la migración 0019
 * la consulta falla (42703, la columna no existe) y el perfil de viajero «no se puede leer», así el
 * checkout no bloquea el pago (OK-8, R11). Con `*` la fila vieja se leería sin los datos y nadie
 * podría pagar, porque guardarlos también fallaría.
 */
export const PROFILE_SELECT =
  'id, rol, nombre, telefono, created_at, fecha_nacimiento, tipo_documento, numero_documento, foto_path';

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
  /** Sube [bytes] a [path] dentro del bucket. */
  uploadPhoto(path: string, bytes: ArrayBuffer, contentType: string): Promise<void>;
  /** Borra objetos del bucket. */
  removePhotos(paths: string[]): Promise<void>;
  /** URL firmada de [path] que vence en [expiresInSeconds]. */
  signedPhotoUrl(path: string, expiresInSeconds: number): Promise<string>;
}

/**
 * `ProfileApi` sobre Supabase (migración 0019, T19). Las políticas de la BD hacen el resto: RLS deja
 * leer y editar solo la fila propia sin cambiar el `rol`, los checks y `guard_profile_datos` validan
 * los datos, y el bucket solo acepta `<uid>/<archivo>` de imagen de hasta 5 MB. No registra nada: un
 * error de la BD puede traer en su detalle la fila con el documento (R7).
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

  async uploadPhoto(path: string, bytes: ArrayBuffer, contentType: string): Promise<void> {
    // Cada foto tiene un nombre nuevo (`<uid>/<timestamp>.<ext>`): nunca se pisa un archivo.
    const { error } = await this.photos().upload(path, bytes, { contentType, upsert: false });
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

  private photos() {
    return this.client.storage.from(PROFILE_PHOTOS_BUCKET);
  }
}
