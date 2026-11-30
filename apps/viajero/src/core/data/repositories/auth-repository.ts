import type { SupabaseClient } from '@supabase/supabase-js';

import { DiversoError } from '../../errors/diverso-error';
import { ArgumentError, StateError } from '../../errors/programming-errors';
import { LEGAL_VERSION } from '../../legal/legal-document';
import { AccountDeletionBlockers, type AccountDeletionResult } from '../../models/account-deletion';
import { isRow, type Row } from '../../models/row';
import { Profile } from '../../models/profile';
import type { EdgeFunctionsApi } from '../services/edge-functions-api';
import { callEdgeFunction } from './call-edge-function';

/**
 * Sesión, consentimientos y eliminación de la cuenta. Los errores de GoTrue NO se traducen: salen
 * como `AuthError` crudo (como `AuthException` en Dart). supabase-js devuelve `{data, error}`; aquí
 * se lanza el `error`. Lo de eliminar la cuenta (T8) sí sale como `DiversoError`, como las reservas.
 *
 * Diferencias con Dart por supabase-js: `currentUserId` / `currentUserEmail` son asíncronos (no hay
 * `currentUser` síncrono; se lee la sesión guardada, sin red) y `onAuthStateChanged` es un callback
 * con función para cancelar en vez de un `Stream`.
 */
export class AuthRepository {
  private readonly client: SupabaseClient;
  private readonly edgeFunctions: EdgeFunctionsApi;

  constructor({ client, edgeFunctions }: { client: SupabaseClient; edgeFunctions: EdgeFunctionsApi }) {
    this.client = client;
    this.edgeFunctions = edgeFunctions;
  }

  /** Inicia sesión con email y contraseña. */
  async signIn({ email, password }: { email: string; password: string }): Promise<void> {
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  /**
   * Registra un viajero nuevo. El trigger `handle_new_user` crea su perfil y, si la versión legal
   * coincide con la del servidor, guarda como evidencia la autorización de datos y la aceptación
   * de términos (Ley 1581 de 2012). Sin [acceptsDocuments] → `ArgumentError` sin llamar al servidor.
   */
  async signUpTraveler({
    name,
    email,
    password,
    acceptsDocuments,
  }: {
    name: string;
    email: string;
    password: string;
    acceptsDocuments: boolean;
  }): Promise<void> {
    if (!acceptsDocuments) throw new ArgumentError('Se requiere la autorización expresa del titular.');
    const { error } = await this.client.auth.signUp({
      email,
      password,
      options: { data: { nombre: name, rol: 'viajero', consentimiento_version: LEGAL_VERSION } },
    });
    if (error) throw error;
  }

  /**
   * Documentos vigentes que el usuario actual aún no ha aceptado (`tratamiento_datos`,
   * `terminos_viajero`). Vacío si está al día.
   */
  async pendingConsents(): Promise<string[]> {
    const { data } = await this.client.rpc('consentimientos_pendientes').throwOnError();
    return Array.isArray(data) ? data.map((e) => String(e)) : [];
  }

  /** Registra la aceptación de un documento en su versión vigente (falla con VERSION_DESACTUALIZADA si no coincide). */
  async recordConsent(type: string): Promise<void> {
    await this.client
      .rpc('registrar_consentimiento', { p_tipo: type, p_version: LEGAL_VERSION, p_origen: 'app' })
      .throwOnError();
  }

  /**
   * Cierra la sesión de ESTE dispositivo (`scope: 'local'`, el default de supabase_flutter).
   * supabase-js usa `global` por defecto: cerraría la sesión en todos los dispositivos del usuario
   * y, sin red, fallaría dejándolo adentro.
   */
  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }

  /**
   * Avisa el id del usuario (o null) en CADA evento de auth, incluida la sesión inicial y los
   * refrescos de token (filtrar repetidos es cosa de quien escucha). Devuelve la función para
   * cancelar. Ojo: no hagas `await` de otra llamada de supabase dentro de [listener] (supabase-js
   * puede bloquearse); difiérela con `setTimeout`.
   */
  onAuthStateChanged(listener: (userId: string | null) => void): () => void {
    const {
      data: { subscription },
    } = this.client.auth.onAuthStateChange((_event, session) => listener(session?.user.id ?? null));
    return () => subscription.unsubscribe();
  }

  async currentUserId(): Promise<string | null> {
    const { data } = await this.client.auth.getSession();
    return data.session?.user.id ?? null;
  }

  async currentUserEmail(): Promise<string | null> {
    const { data } = await this.client.auth.getSession();
    return data.session?.user.email ?? null;
  }

  /** Perfil del usuario con sesión; sin sesión → `StateError('No hay sesión activa')`. */
  async currentProfile(): Promise<Profile> {
    const uid = await this.currentUserId();
    if (uid === null) throw new StateError('No hay sesión activa');
    const { data } = await this.client.from('profiles').select().eq('id', uid).single().throwOnError();
    return Profile.fromMap(data as Row);
  }

  /**
   * Qué impide eliminar la cuenta con sesión (`bloqueos_eliminacion_cuenta`, 0022), con la misma regla
   * que aplica `cuenta-eliminar`. Sin argumentos: la base usa `auth.uid()`. Los errores salen como
   * `DiversoError` (`NO_AUTENTICADO`, `CUENTA_NO_EXISTE` si la cuenta ya se eliminó, `ERROR_BD`…).
   */
  async deletionBlockers(): Promise<AccountDeletionBlockers> {
    let data: unknown;
    try {
      ({ data } = await this.client.rpc('bloqueos_eliminacion_cuenta').throwOnError());
    } catch (e) {
      throw DiversoError.fromPostgrest(e);
    }
    if (!isRow(data)) throw new DiversoError('ERROR_BD', 'bloqueos_eliminacion_cuenta no devolvió un objeto');
    return AccountDeletionBlockers.fromMap(data);
  }

  /**
   * Elimina la cuenta con sesión (`cuenta-eliminar`, L8): sus fotos y su usuario; reservas, pagos y
   * reseñas quedan anónimos (0022). NO cierra la sesión: eso lo hace quien llama, después de dejar el
   * aviso del login y olvidar lo guardado en el teléfono (el guard reacciona al cierre).
   * - 200 → `deleted`. También 401 y 404: la cuenta ya no existe (la respuesta de una eliminación que
   *   sí ocurrió se perdió y se reintentó, o un doble toque). El 401 puede venir del gateway sin código.
   * - 409 `CUENTA_CON_PENDIENTES` → `blocked`, con las listas que mandó el servidor (pueden venir vacías).
   * - 403 `CUENTA_NO_ELIMINABLE` (agencia o admin) → `notAllowed`.
   * - 500 o sin red: lanza el `DiversoError` (`ERROR_INTERNO`, `SIN_CONEXION`…): se puede reintentar.
   */
  async deleteAccount(): Promise<AccountDeletionResult> {
    try {
      await callEdgeFunction(this.edgeFunctions, 'cuenta-eliminar', {});
      return { outcome: 'deleted' };
    } catch (e) {
      if (!(e instanceof DiversoError)) throw e;
      switch (e.status) {
        case 401:
        case 404:
          return { outcome: 'deleted' };
        case 409:
          return { outcome: 'blocked', blockers: AccountDeletionBlockers.fromConflict(e.details) };
        case 403:
          return { outcome: 'notAllowed' };
        default:
          throw e;
      }
    }
  }
}
