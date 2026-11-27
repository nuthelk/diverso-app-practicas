import type { SupabaseClient } from '@supabase/supabase-js';

import { StateError, type ProfileApi, type Row } from '@/core';

/** Una columna que solo existe desde la migración 0019 (D-f). */
const TRAVELER_DETAILS_COLUMN = 'tipo_documento';

const UNAVAILABLE = 'Los datos del viajero llegan con la migración 0019 (T19).';

/**
 * `ProfileApi` PROVISIONAL hasta T19, que la reemplaza por `ProfileApiSupabase` junto con la
 * migración 0019. Lee la fila de `profiles` igual que hoy (`select()` = todas las columnas que
 * existan, sin nombrar las nuevas) y no escribe nada.
 *
 * Mientras la fila no traiga las columnas del viajero (base sin 0019), el perfil de viajero «no se
 * puede leer» (`StateError`): el checkout trata un perfil ilegible como «no bloquear» (OK-8), así
 * que el pago sigue como antes en vez de exigir unos datos que todavía no se pueden guardar. Con la
 * base ya migrada la fila se lee normal. Guardar, la foto y las URL firmadas fallan con el mismo
 * `StateError` sin llamar al servidor.
 *
 * Fuera de `@/core` a propósito: es cableado temporal de la app, no un contrato.
 */
export class ProvisionalProfileApi implements ProfileApi {
  private readonly client: SupabaseClient;

  constructor({ client }: { client: SupabaseClient }) {
    this.client = client;
  }

  async currentUserId(): Promise<string | null> {
    const { data } = await this.client.auth.getSession();
    return data.session?.user.id ?? null;
  }

  async profile(userId: string): Promise<Row> {
    const { data } = await this.client.from('profiles').select().eq('id', userId).single().throwOnError();
    const row = data as Row;
    if (!(TRAVELER_DETAILS_COLUMN in row)) throw new StateError(UNAVAILABLE);
    return row;
  }

  async updateProfile(_userId: string, _changes: Row): Promise<Row> {
    throw new StateError(UNAVAILABLE);
  }

  async uploadPhoto(_path: string, _bytes: ArrayBuffer, _contentType: string): Promise<void> {
    throw new StateError(UNAVAILABLE);
  }

  async removePhotos(_paths: string[]): Promise<void> {
    throw new StateError(UNAVAILABLE);
  }

  async signedPhotoUrl(_path: string, _expiresInSeconds: number): Promise<string> {
    throw new StateError(UNAVAILABLE);
  }
}
