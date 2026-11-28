import { PostgrestError } from '@supabase/supabase-js';

import { ProfileRepository } from '@/core/data/repositories/profile-repository';
import { PROFILE_PHOTOS_BUCKET, PROFILE_SELECT, ProfileApiSupabase } from '@/core/data/services/profile-api';
import { DocumentType, UserRole } from '@/core/models/enums';
import { localDate, utcDate } from '@/core/utils/dates';

import { capture } from '../../../support/errors';
import {
  createFakeSupabase,
  fakeSession,
  postgrestErrorBody,
  type HttpRequest,
  type HttpResponse,
} from '../../../support/fake-supabase';

/**
 * `ProfileApiSupabase` (T19) sobre un Supabase falso a nivel HTTP: lo que de verdad le llega a
 * PostgREST (`profiles`) y a Storage (`profile-photos`), y, con `ProfileRepository` encima, el mapeo
 * fila ↔ modelo, la ruta del archivo y el orden subir → guardar la ruta → borrar la anterior.
 */

const UID = 'viajero-1';
/** 27 de noviembre de 2026, 10:00 en Bogotá. */
const now = utcDate(2026, 11, 27, 15);
const NEW_PATH = `${UID}/${now.getTime()}.jpg`;

/** Fila completa de `profiles` como la devuelve PostgREST con 0019 aplicada. */
const fullRow = {
  id: UID,
  rol: 'viajero',
  nombre: 'Valentina Restrepo',
  telefono: '3104567890',
  created_at: '2026-11-02T14:30:00+00:00',
  fecha_nacimiento: '1998-04-17',
  tipo_documento: 'pasaporte',
  numero_documento: 'AB123456',
  foto_path: `${UID}/100.jpg`,
};

type Handler = (request: HttpRequest) => HttpResponse | undefined;

/** Cliente real de supabase-js con sesión; [handler] contesta lo que no sea el login (si devuelve undefined, 404). */
async function setup(handler: Handler = () => undefined) {
  const { client, requests } = createFakeSupabase((p) => {
    if (p.path === '/auth/v1/token') return { body: fakeSession(UID) };
    return handler(p) ?? { status: 404, body: { message: 'sin respuesta en la prueba' } };
  });
  await client.auth.signInWithPassword({ email: 'ana@diverso.test', password: 'x' });
  const api = new ProfileApiSupabase({ client });
  const repo = new ProfileRepository({ api, clock: () => now });
  /** Lo que le llegó al servidor después del login (PostgREST y Storage). */
  const sent = () => requests.filter((p) => p.path.startsWith('/rest/') || p.path.startsWith('/storage/'));
  return { client, api, repo, sent };
}

/** `METODO /ruta` de cada pedido, para comprobar el orden. */
const steps = (requests: HttpRequest[]) => requests.map((p) => `${p.method} ${decodeURIComponent(p.path)}`);

const isProfiles = (p: HttpRequest) => p.path === '/rest/v1/profiles';
const objectPath = (path: string) => `/storage/v1/object/${PROFILE_PHOTOS_BUCKET}/${path}`;

describe('ProfileApiSupabase: lo que le llega al servidor', () => {
  test('sin sesión no hay usuario; con sesión, el id de la sesión guardada', async () => {
    const { client } = createFakeSupabase();
    expect(await new ProfileApiSupabase({ client }).currentUserId()).toBeNull();
    const { api } = await setup();
    expect(await api.currentUserId()).toBe(UID);
  });

  test('profile: GET de la fila del usuario con las columnas nombradas (también las de 0019)', async () => {
    const { api, sent } = await setup((p) => (isProfiles(p) ? { body: fullRow } : undefined));
    expect(await api.profile(UID)).toEqual(fullRow);
    const [get] = sent();
    expect(get!.method).toBe('GET');
    expect(get!.params['id']).toEqual([`eq.${UID}`]);
    expect(get!.params['select']).toEqual([PROFILE_SELECT.replace(/\s/g, '')]);
    expect(PROFILE_SELECT.split(',').map((c) => c.trim())).toEqual([
      'id',
      'rol',
      'nombre',
      'telefono',
      'created_at',
      'fecha_nacimiento',
      'tipo_documento',
      'numero_documento',
      'foto_path',
    ]);
    // Una sola fila (`.single()`): PostgREST responde un objeto, no una lista.
    expect(get!.headers['accept']).toBe('application/vnd.pgrst.object+json');
  });

  test('updateProfile: PATCH solo de la fila del usuario con las columnas de la BD, y devuelve la fila guardada', async () => {
    const saved = { ...fullRow, nombre: 'Ana' };
    const { api, sent } = await setup((p) => (isProfiles(p) ? { body: saved } : undefined));
    expect(await api.updateProfile(UID, { nombre: 'Ana', telefono: null })).toEqual(saved);
    const [patch] = sent();
    expect(patch!.method).toBe('PATCH');
    expect(patch!.params['id']).toEqual([`eq.${UID}`]);
    expect(patch!.params['select']).toEqual([PROFILE_SELECT.replace(/\s/g, '')]);
    expect(patch!.body).toEqual({ nombre: 'Ana', telefono: null });
    expect(patch!.headers['prefer']).toContain('return=representation');
  });

  test('uploadPhoto: POST de los bytes al bucket privado con su tipo, sin pisar un archivo existente', async () => {
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    const { api, sent } = await setup((p) =>
      p.method === 'POST' && p.path === objectPath(NEW_PATH) ? { body: { Key: `${PROFILE_PHOTOS_BUCKET}/${NEW_PATH}`, Id: 'o1' } } : undefined,
    );
    await api.uploadPhoto(NEW_PATH, bytes, 'image/jpeg');
    const [post] = sent();
    expect(steps([post!])).toEqual([`POST ${objectPath(NEW_PATH)}`]);
    expect(post!.body).toBe(bytes);
    expect(post!.headers['content-type']).toBe('image/jpeg');
    expect(post!.headers['x-upsert']).toBe('false');
    expect(post!.headers['authorization']).toMatch(/^Bearer /);
  });

  test('removePhotos: DELETE del bucket con las rutas', async () => {
    const { api, sent } = await setup((p) => (p.method === 'DELETE' ? { body: [] } : undefined));
    await api.removePhotos([`${UID}/100.jpg`]);
    const [del] = sent();
    expect(steps([del!])).toEqual([`DELETE /storage/v1/object/${PROFILE_PHOTOS_BUCKET}`]);
    expect(del!.body).toEqual({ prefixes: [`${UID}/100.jpg`] });
  });

  test('signedPhotoUrl: firma la ruta por los segundos pedidos y devuelve la URL completa', async () => {
    const { api, sent } = await setup((p) =>
      p.path === `/storage/v1/object/sign/${PROFILE_PHOTOS_BUCKET}/${UID}/100.jpg`
        ? { body: { signedURL: `/object/sign/${PROFILE_PHOTOS_BUCKET}/${UID}/100.jpg?token=firma` } }
        : undefined,
    );
    expect(await api.signedPhotoUrl(`${UID}/100.jpg`, 3600)).toBe(
      `http://127.0.0.1:54331/storage/v1/object/sign/${PROFILE_PHOTOS_BUCKET}/${UID}/100.jpg?token=firma`,
    );
    expect(sent()[0]!.method).toBe('POST');
    expect(sent()[0]!.body).toEqual({ expiresIn: 3600 });
  });

  test('los errores de Storage salen crudos (como los de PostgREST con throwOnError)', async () => {
    const storageError = { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' };
    const { api } = await setup((p) => (p.path.startsWith('/storage/') ? { status: 400, body: storageError } : undefined));
    for (const action of [
      () => api.uploadPhoto(NEW_PATH, new ArrayBuffer(1), 'image/png'),
      () => api.removePhotos([NEW_PATH]),
      () => api.signedPhotoUrl(NEW_PATH, 3600),
    ]) {
      const e = await capture<Error>(action);
      expect(e).toBeInstanceOf(Error);
      expect(e.message).toBe('new row violates row-level security policy');
    }
  });
});

describe('ProfileRepository sobre ProfileApiSupabase', () => {
  test('mapeo fila → modelo: cada columna de profiles llega a su campo del perfil', async () => {
    const { repo } = await setup((p) => (isProfiles(p) ? { body: fullRow } : undefined));
    const profile = await repo.current();
    expect(profile).toMatchObject({
      id: UID,
      role: UserRole.traveler,
      name: 'Valentina Restrepo',
      phone: '3104567890',
      createdAt: new Date('2026-11-02T14:30:00+00:00'),
      birthDate: localDate(1998, 4, 17),
      documentType: DocumentType.passport,
      documentNumber: 'AB123456',
      photoPath: `${UID}/100.jpg`,
    });
    expect(profile.hasTravelerDetails).toBe(true);
  });

  test('una base sin 0019 no tiene las columnas: el perfil no se puede leer (y el checkout no bloquea el pago)', async () => {
    const { repo } = await setup((p) =>
      isProfiles(p) ? { status: 400, body: postgrestErrorBody('column profiles.fecha_nacimiento does not exist', { code: '42703' }) } : undefined,
    );
    const e = await capture<PostgrestError>(() => repo.current());
    expect(e).toBeInstanceOf(PostgrestError);
    expect(e.code).toBe('42703');
  });

  test('mapeo modelo → fila: «Completa tus datos» escribe fecha ISO, tipo, número normalizado y celular', async () => {
    const { repo, sent } = await setup((p) =>
      isProfiles(p) && p.method === 'PATCH' ? { body: { ...fullRow, ...(p.body as object) } } : undefined,
    );
    const profile = await repo.updateTravelerDetails({
      birthDate: localDate(1998, 4, 17),
      phone: '3104567890',
      documentType: DocumentType.citizenId,
      documentNumber: '1.020.304.050',
    });
    expect(sent().map((p) => p.body)).toEqual([
      { fecha_nacimiento: '1998-04-17', tipo_documento: 'cc', numero_documento: '1020304050', telefono: '3104567890' },
    ]);
    expect(profile).toMatchObject({ documentType: DocumentType.citizenId, documentNumber: '1020304050', hasTravelerDetails: true });
  });

  test('un rechazo del servidor (check o guardia) sale crudo y no se registra en la consola', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { repo } = await setup((p) =>
        isProfiles(p) ? { status: 400, body: postgrestErrorBody('FECHA_NACIMIENTO_INVALIDA') } : undefined,
      );
      const e = await capture<PostgrestError>(() =>
        repo.updateTravelerDetails({
          birthDate: localDate(1998, 4, 17),
          phone: '3104567890',
          documentType: DocumentType.citizenId,
          documentNumber: '1020304050',
        }),
      );
      expect(e.message).toBe('FECHA_NACIMIENTO_INVALIDA');
      expect(warn).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
      error.mockRestore();
    }
  });

  test('foto nueva: sube a `<uid>/<timestamp>.jpg`, guarda la ruta y RECIÉN ENTONCES borra la anterior', async () => {
    const { repo, sent } = await setup((p) => {
      if (isProfiles(p) && p.method === 'GET') return { body: fullRow };
      if (isProfiles(p) && p.method === 'PATCH') return { body: { ...fullRow, ...(p.body as object) } };
      if (p.method === 'POST' && p.path === objectPath(NEW_PATH)) return { body: { Key: 'k', Id: 'o1' } };
      if (p.method === 'DELETE') return { body: [] };
      return undefined;
    });
    const profile = await repo.uploadPhoto({ bytes: new ArrayBuffer(4), contentType: 'image/jpeg' });
    expect(steps(sent())).toEqual([
      'GET /rest/v1/profiles',
      `POST ${objectPath(NEW_PATH)}`,
      'PATCH /rest/v1/profiles',
      `DELETE /storage/v1/object/${PROFILE_PHOTOS_BUCKET}`,
    ]);
    expect(sent()[2]!.body).toEqual({ foto_path: NEW_PATH });
    expect(sent()[3]!.body).toEqual({ prefixes: [`${UID}/100.jpg`] });
    expect(profile.photoPath).toBe(NEW_PATH);
  });

  test('si la BD rechaza la ruta (FOTO_PATH_INVALIDO), la foto anterior NO se borra: solo la recién subida', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { repo, sent } = await setup((p) => {
        if (isProfiles(p) && p.method === 'GET') return { body: fullRow };
        if (isProfiles(p) && p.method === 'PATCH') return { status: 400, body: postgrestErrorBody('FOTO_PATH_INVALIDO') };
        if (p.method === 'POST') return { body: { Key: 'k', Id: 'o1' } };
        if (p.method === 'DELETE') return { body: [] };
        return undefined;
      });
      const e = await capture<PostgrestError>(() => repo.uploadPhoto({ bytes: new ArrayBuffer(4), contentType: 'image/jpeg' }));
      expect(e.message).toBe('FOTO_PATH_INVALIDO');
      const deletes = sent().filter((p) => p.method === 'DELETE');
      expect(deletes.map((p) => p.body)).toEqual([{ prefixes: [NEW_PATH] }]);
    } finally {
      warn.mockRestore();
    }
  });

  test('si la subida falla, no se toca la fila ni la foto anterior', async () => {
    const { repo, sent } = await setup((p) => {
      if (isProfiles(p) && p.method === 'GET') return { body: fullRow };
      if (p.method === 'POST') return { status: 413, body: { statusCode: '413', error: 'Payload too large', message: 'The object exceeded the maximum allowed size' } };
      return undefined;
    });
    await expect(repo.uploadPhoto({ bytes: new ArrayBuffer(4), contentType: 'image/png' })).rejects.toThrow('maximum allowed size');
    expect(steps(sent())).toEqual(['GET /rest/v1/profiles', `POST ${objectPath(`${UID}/${now.getTime()}.png`)}`]);
  });

  test('quitar la foto: la ruta en null y después el archivo', async () => {
    const { repo, sent } = await setup((p) => {
      if (isProfiles(p) && p.method === 'GET') return { body: fullRow };
      if (isProfiles(p) && p.method === 'PATCH') return { body: { ...fullRow, foto_path: null } };
      if (p.method === 'DELETE') return { body: [] };
      return undefined;
    });
    const profile = await repo.removePhoto();
    expect(steps(sent())).toEqual(['GET /rest/v1/profiles', 'PATCH /rest/v1/profiles', `DELETE /storage/v1/object/${PROFILE_PHOTOS_BUCKET}`]);
    expect(sent()[1]!.body).toEqual({ foto_path: null });
    expect(sent()[2]!.body).toEqual({ prefixes: [`${UID}/100.jpg`] });
    expect(profile.photoPath).toBeNull();
  });

  test('photoUrl firma por una hora (createSignedUrl(path, 3600))', async () => {
    const { repo, sent } = await setup((p) =>
      p.path.startsWith('/storage/v1/object/sign/') ? { body: { signedURL: `/object/sign/${PROFILE_PHOTOS_BUCKET}/${UID}/100.jpg?token=t` } } : undefined,
    );
    expect(await repo.photoUrl(`${UID}/100.jpg`)).toMatch(/\/storage\/v1\/object\/sign\/profile-photos\/viajero-1\/100\.jpg\?token=t$/);
    expect(sent()[0]!.body).toEqual({ expiresIn: 3600 });
  });
});
