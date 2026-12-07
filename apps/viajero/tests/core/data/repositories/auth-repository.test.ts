import { AuthError } from '@supabase/supabase-js';

import { AuthRepository } from '@/core/data/repositories/auth-repository';
import { DiversoError } from '@/core/errors/diverso-error';
import { ArgumentError, StateError } from '@/core/errors/programming-errors';
import { LEGAL_VERSION } from '@/core/legal/legal-document';
import { AccountDeletionBlockers } from '@/core/models/account-deletion';
import { UserRole } from '@/core/models/enums';

import { capture, httpError, networkError } from '../../../support/errors';
import { FakeEdgeFunctions } from '../../../support/fake-edge-functions';
import { createFakeSupabase, fakeSession, postgrestErrorBody, type Responder } from '../../../support/fake-supabase';

/** `AuthRepository` no tiene test en Dart: se prueba contra el Supabase falso (GoTrue + PostgREST). */
const gotrue: Responder = (p) => {
  if (p.path === '/auth/v1/token') {
    const { password } = p.body as { password: string };
    return password === 'buena'
      ? { body: fakeSession('viajero-1', 'ana@diverso.test') }
      : { status: 400, body: { code: 'invalid_credentials', msg: 'Invalid login credentials' } };
  }
  if (p.path === '/auth/v1/signup') return { body: fakeSession('nuevo-1', 'nuevo@diverso.test') };
  if (p.path === '/auth/v1/logout') return { status: 204 };
  if (p.path === '/rest/v1/rpc/consentimientos_pendientes') return { body: ['tratamiento_datos', 'terminos_viajero'] };
  if (p.path === '/rest/v1/profiles') return { body: { id: 'viajero-1', rol: 'viajero', nombre: 'Ana', telefono: null } };
  return { status: 204 };
};

/** Ninguna prueba de sesión llama a una Edge Function: si alguna lo hiciera, falla. */
const noFunctions = () => new FakeEdgeFunctions((fn) => new Error(`no se esperaba llamar a ${fn}`));

const setup = () => {
  const { client, requests } = createFakeSupabase(gotrue);
  return { repo: new AuthRepository({ client, edgeFunctions: noFunctions() }), requests };
};

describe('sesión', () => {
  test('signOut cierra SOLO la sesión de este dispositivo (scope local, como supabase_flutter)', async () => {
    // supabase-js usa `global` por defecto: cerraría la sesión en todos los dispositivos (la web se
    // cayó al cerrar sesión en el celular) y sin red fallaría dejando al usuario adentro.
    const { repo, requests } = setup();
    await repo.signIn({ email: 'ana@diverso.test', password: 'buena' });
    await repo.signOut();
    const logout = requests.find((p) => p.path === '/auth/v1/logout');
    expect(logout?.params['scope']).toEqual(['local']);
    expect(await repo.currentUserId()).toBeNull();
  });

  test('signIn con email y contraseña deja la sesión: id, email y perfil', async () => {
    const { repo, requests } = setup();
    expect(await repo.currentUserId()).toBeNull();
    await repo.signIn({ email: 'ana@diverso.test', password: 'buena' });
    expect(requests[0]!.params['grant_type']).toEqual(['password']);
    expect(await repo.currentUserId()).toBe('viajero-1');
    expect(await repo.currentUserEmail()).toBe('ana@diverso.test');
    const profile = await repo.currentProfile();
    expect(profile).toMatchObject({ id: 'viajero-1', role: UserRole.traveler, name: 'Ana' });
    const profileQuery = requests.find((p) => p.path === '/rest/v1/profiles')!;
    expect(profileQuery.params['id']).toEqual(['eq.viajero-1']);
    // Con sesión, PostgREST recibe el JWT del viajero (no la clave publicable).
    expect(profileQuery.headers['authorization']).toMatch(/^Bearer .+\..+\.firma$/);
  });

  test('credenciales malas: lanza el AuthError crudo (no se traduce, como en Dart)', async () => {
    const { repo } = setup();
    const e = await capture(() => repo.signIn({ email: 'ana@diverso.test', password: 'mala' }));
    expect(e).toBeInstanceOf(AuthError);
    expect(await repo.currentUserId()).toBeNull();
  });

  test('currentProfile sin sesión: StateError', async () => {
    const { repo } = setup();
    await expect(repo.currentProfile()).rejects.toBeInstanceOf(StateError);
  });

  test('onAuthStateChanged emite el id en cada cambio (también la sesión inicial) y se puede cancelar', async () => {
    const { repo } = setup();
    const ids: (string | null)[] = [];
    const unsubscribe = repo.onAuthStateChanged((id) => ids.push(id));
    await repo.signIn({ email: 'ana@diverso.test', password: 'buena' });
    await repo.signOut();
    await new Promise((r) => setTimeout(r, 0));
    expect(ids[0]).toBeNull();
    expect(ids).toContain('viajero-1');
    expect(ids.at(-1)).toBeNull();
    unsubscribe();
    const before = ids.length;
    await repo.signIn({ email: 'ana@diverso.test', password: 'buena' });
    expect(ids).toHaveLength(before);
  });
});

describe('registro y consentimientos', () => {
  test('signUpTraveler manda nombre, rol y versión legal en los metadatos', async () => {
    const { repo, requests } = setup();
    await repo.signUpTraveler({ name: 'Nuevo', email: 'nuevo@diverso.test', password: 'clave123', acceptsDocuments: true });
    const p = requests.find((x) => x.path === '/auth/v1/signup')!;
    expect(p.body).toMatchObject({
      email: 'nuevo@diverso.test',
      password: 'clave123',
      data: { nombre: 'Nuevo', rol: 'viajero', consentimiento_version: LEGAL_VERSION },
    });
  });

  test('sin aceptar los documentos: ArgumentError y no llama al servidor', async () => {
    const { repo, requests } = setup();
    const e = await capture<Error>(() =>
      repo.signUpTraveler({ name: 'N', email: 'n@d.co', password: 'x', acceptsDocuments: false }),
    );
    expect(e).toBeInstanceOf(ArgumentError);
    expect(e.message).toBe('Se requiere la autorización expresa del titular.');
    expect(requests).toHaveLength(0);
  });

  test('pendingConsents devuelve los tipos; recordConsent manda la versión vigente', async () => {
    const { repo, requests } = setup();
    expect(await repo.pendingConsents()).toEqual(['tratamiento_datos', 'terminos_viajero']);
    await repo.recordConsent('terminos_viajero');
    const p = requests.find((x) => x.path === '/rest/v1/rpc/registrar_consentimiento')!;
    expect(p.body).toStrictEqual({ p_tipo: 'terminos_viajero', p_version: 'v4-2026-12', p_origen: 'app' });
  });

  test('pendingConsents: si la RPC no devuelve lista, []', async () => {
    const { client } = createFakeSupabase(() => ({ body: { raro: true } }));
    expect(await new AuthRepository({ client, edgeFunctions: noFunctions() }).pendingConsents()).toEqual([]);
  });
});

/**
 * Eliminar la cuenta (T8): los bloqueos con la RPC de 0022 (L7) y la Edge Function `cuenta-eliminar`
 * (L8). El repositorio traduce cada respuesta a un resultado; cerrar la sesión lo hace quien llama
 * (el view model), después de dejar el aviso del login y olvidar lo guardado en el teléfono.
 */
describe('eliminar la cuenta', () => {
  const BLOCKERS_PATH = '/rest/v1/rpc/bloqueos_eliminacion_cuenta';

  const withBlockers = (response: { status?: number; body?: unknown }) => {
    const { client, requests } = createFakeSupabase((p) => (p.path === BLOCKERS_PATH ? response : gotrue(p)));
    return { repo: new AuthRepository({ client, edgeFunctions: noFunctions() }), requests };
  };

  describe('deletionBlockers (bloqueos_eliminacion_cuenta)', () => {
    test('sin argumentos (la base usa auth.uid() de la sesión) y con el modelo ya armado', async () => {
      const { repo, requests } = withBlockers({
        body: { eliminable: false, rol: 'viajero', reservas_activas: ['DIV-FUT01'], reembolsos_en_curso: ['DIV-CAN01'] },
      });
      await repo.signIn({ email: 'ana@diverso.test', password: 'buena' });

      const blockers = await repo.deletionBlockers();

      expect(blockers).toBeInstanceOf(AccountDeletionBlockers);
      expect(blockers).toMatchObject({ deletable: false, role: UserRole.traveler, activeBookings: ['DIV-FUT01'], refundsInProgress: ['DIV-CAN01'] });
      const call = requests.find((p) => p.path === BLOCKERS_PATH)!;
      expect(call.method).toBe('POST');
      expect(call.body).toStrictEqual({});
      expect(call.headers['authorization']).toMatch(/^Bearer .+\..+\.firma$/);
    });

    test.each(['NO_AUTENTICADO', 'CUENTA_NO_EXISTE'])('el error %s de la RPC sale como DiversoError con su código', async (code) => {
      const { repo } = withBlockers({ status: 400, body: postgrestErrorBody(code) });
      const e = await capture<DiversoError>(() => repo.deletionBlockers());
      expect(e).toBeInstanceOf(DiversoError);
      expect(e.code).toBe(code);
    });

    test('una respuesta que no es un objeto: DiversoError (nunca un «se puede» inventado)', async () => {
      const { repo } = withBlockers({ body: [] });
      const e = await capture<DiversoError>(() => repo.deletionBlockers());
      expect(e).toBeInstanceOf(DiversoError);
    });
  });

  describe('deleteAccount (cuenta-eliminar)', () => {
    const withFunction = (respond: () => unknown) => {
      const { client, requests } = createFakeSupabase(gotrue);
      const edgeFunctions = new FakeEdgeFunctions(respond);
      return { repo: new AuthRepository({ client, edgeFunctions }), edgeFunctions, requests };
    };

    test('200: POST {} a cuenta-eliminar → eliminada, y NO cierra la sesión (lo hace el view model)', async () => {
      const { repo, edgeFunctions, requests } = withFunction(() => ({ eliminada: true }));
      await repo.signIn({ email: 'ana@diverso.test', password: 'buena' });

      expect(await repo.deleteAccount()).toEqual({ outcome: 'deleted' });

      expect(edgeFunctions.calls).toEqual([['cuenta-eliminar', {}]]);
      expect(requests.some((p) => p.path === '/auth/v1/logout')).toBe(false);
      expect(await repo.currentUserId()).toBe('viajero-1');
    });

    test.each([
      ['401 NO_AUTENTICADO (la respuesta de una eliminación que sí ocurrió se perdió)', httpError(401, { error: 'NO_AUTENTICADO', mensaje: 'x' })],
      ['401 del gateway, sin código', httpError(401, { code: 401, message: 'Invalid JWT' })],
      ['404 CUENTA_NO_EXISTE', httpError(404, { error: 'CUENTA_NO_EXISTE', mensaje: 'x' })],
    ])('%s: la cuenta ya no existe → eliminada', async (_name, failure) => {
      const { repo } = withFunction(() => failure);
      expect(await repo.deleteAccount()).toEqual({ outcome: 'deleted' });
    });

    test('409 CUENTA_CON_PENDIENTES → bloqueada con las listas del servidor', async () => {
      const { repo } = withFunction(() =>
        httpError(409, { error: 'CUENTA_CON_PENDIENTES', mensaje: 'x', reservas_activas: ['DIV-FUT01'], reembolsos_en_curso: [] }),
      );
      const result = await repo.deleteAccount();
      expect(result.outcome).toBe('blocked');
      expect(result.outcome === 'blocked' && result.blockers).toMatchObject({
        deletable: false,
        activeBookings: ['DIV-FUT01'],
        refundsInProgress: [],
      });
    });

    test('409 con las listas vacías (una regla nueva del servidor): bloqueada igual', async () => {
      const { repo } = withFunction(() => httpError(409, { error: 'CUENTA_CON_PENDIENTES', reservas_activas: [], reembolsos_en_curso: [] }));
      const result = await repo.deleteAccount();
      expect(result.outcome === 'blocked' && result.blockers).toMatchObject({ activeBookings: [], refundsInProgress: [] });
    });

    test('403 CUENTA_NO_ELIMINABLE (agencia o admin) → no permitida', async () => {
      const { repo } = withFunction(() => httpError(403, { error: 'CUENTA_NO_ELIMINABLE', mensaje: 'x' }));
      expect(await repo.deleteAccount()).toEqual({ outcome: 'notAllowed' });
    });

    test.each([
      ['500 ERROR_INTERNO', httpError(500, { error: 'ERROR_INTERNO', mensaje: 'x' }), 'ERROR_INTERNO'],
      ['502 sin cuerpo', httpError(502, {}), 'ERROR_SERVIDOR'],
      ['red caída', networkError(), 'SIN_CONEXION'],
    ])('%s: lanza el DiversoError (reintentable) y no toca la sesión', async (_name, failure, code) => {
      const { repo, requests } = withFunction(() => failure);
      await repo.signIn({ email: 'ana@diverso.test', password: 'buena' });

      const e = await capture<DiversoError>(() => repo.deleteAccount());

      expect(e).toBeInstanceOf(DiversoError);
      expect(e.code).toBe(code);
      expect(requests.some((p) => p.path === '/auth/v1/logout')).toBe(false);
      expect(await repo.currentUserId()).toBe('viajero-1');
    });
  });
});
