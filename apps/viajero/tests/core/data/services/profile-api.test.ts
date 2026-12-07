import { PostgrestError } from '@supabase/supabase-js';

import { ProfileRepository } from '@/core/data/repositories/profile-repository';
import {
  PROFILE_PHOTO_CACHE_SECONDS,
  PROFILE_PHOTOS_BUCKET,
  PROFILE_SELECT,
  ProfileApiSupabase,
} from '@/core/data/services/profile-api';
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
 * fila ↔ modelo, la ruta del archivo (una sola, `<uid>/avatar`, que se pisa: 0020) y el orden
 * subir → guardar la ruta → borrar la foto de antes de 0020.
 */

const UID = 'viajero-1';
/** 27 de noviembre de 2026, 10:00 en Bogotá. */
const now = utcDate(2026, 11, 27, 15);
/** La única foto del viajero (0020). */
const AVATAR = `${UID}/avatar`;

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
  celular_emergencia: '3109876543',
  foto_path: `${UID}/100.jpg`,
};

type Handler = (request: HttpRequest) => HttpResponse | undefined;

/**
 * Cliente real de supabase-js con sesión; [handler] contesta lo que no sea el login (si devuelve
 * undefined, 404). Con [httpCache], el cliente tiene la caché HTTP del teléfono (`createFakeSupabase`).
 */
async function setup(handler: Handler = () => undefined, { httpCache = false }: { httpCache?: boolean } = {}) {
  const { client, requests } = createFakeSupabase(
    (p) => {
      if (p.path === '/auth/v1/token') return { body: fakeSession(UID) };
      return handler(p) ?? { status: 404, body: { message: 'sin respuesta en la prueba' } };
    },
    { httpCache },
  );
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
const infoPath = (path: string) => `/storage/v1/object/info/${PROFILE_PHOTOS_BUCKET}/${path}`;
const signPath = (path: string) => `/storage/v1/object/sign/${PROFILE_PHOTOS_BUCKET}/${path}`;
/** Lo que responde Storage a `info` (snake_case, como el servidor). */
const infoBody = (path: string, version: string) => ({
  id: 'o1',
  name: path,
  bucket_id: PROFILE_PHOTOS_BUCKET,
  version,
  etag: '"251381a625e2d12ee7212cafd5cc4920"',
  last_modified: '2026-11-28T17:16:44.561Z',
  created_at: '2026-11-28T17:16:44.561Z',
  content_type: 'image/jpeg',
  cache_control: `max-age=${PROFILE_PHOTO_CACHE_SECONDS}`,
});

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
      'celular_emergencia',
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

  test('uploadPhoto: POST de los bytes al bucket privado con su tipo; por defecto no pisa un archivo existente', async () => {
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    const { api, sent } = await setup((p) =>
      p.method === 'POST' && p.path === objectPath(AVATAR) ? { body: { Key: `${PROFILE_PHOTOS_BUCKET}/${AVATAR}`, Id: 'o1' } } : undefined,
    );
    await api.uploadPhoto(AVATAR, bytes, 'image/jpeg');
    const [post] = sent();
    expect(steps([post!])).toEqual([`POST ${objectPath(AVATAR)}`]);
    expect(post!.body).toBe(bytes);
    expect(post!.headers['content-type']).toBe('image/jpeg');
    expect(post!.headers['x-upsert']).toBe('false');
    expect(post!.headers['cache-control']).toBe('max-age=0');
    expect(post!.headers['authorization']).toMatch(/^Bearer /);
  });

  test('uploadPhoto con `overwrite`: pisa el objeto (x-upsert) y lo guarda SIN caché HTTP (max-age=0)', async () => {
    const { api, sent } = await setup((p) => (p.method === 'POST' ? { body: { Key: 'k', Id: 'o1' } } : undefined));
    await api.uploadPhoto(AVATAR, new ArrayBuffer(2), 'image/webp', { overwrite: true });
    const [post] = sent();
    expect(post!.headers['x-upsert']).toBe('true');
    expect(post!.headers['content-type']).toBe('image/webp');
    // Storage devuelve este Cache-Control también en `info` (la versión): con max-age > 0 el teléfono la
    // reusa y, al pisar el avatar, la clave de caché sería la de la foto vieja (L27).
    expect(PROFILE_PHOTO_CACHE_SECONDS).toBe(0);
    expect(post!.headers['cache-control']).toBe('max-age=0');
  });

  test('photoVersion: GET de la info del objeto y devuelve su versión (cambia con cada subida)', async () => {
    const { api, sent } = await setup((p) => (p.method === 'GET' && p.path === infoPath(AVATAR) ? { body: infoBody(AVATAR, 'b3427858') } : undefined));
    expect(await api.photoVersion(AVATAR)).toBe('b3427858');
    expect(steps(sent())).toEqual([`GET ${infoPath(AVATAR)}`]);
    expect(sent()[0]!.headers['authorization']).toMatch(/^Bearer /);
  });

  test('photoVersion: sin versión usa el ETag; sin ninguno de los dos, null', async () => {
    const { api } = await setup((p) => {
      if (p.path === infoPath('con-etag')) return { body: { ...infoBody('con-etag', ''), version: null } };
      if (p.path === infoPath('sin-nada')) return { body: { ...infoBody('sin-nada', ''), version: null, etag: null } };
      return undefined;
    });
    expect(await api.photoVersion('con-etag')).toBe('"251381a625e2d12ee7212cafd5cc4920"');
    expect(await api.photoVersion('sin-nada')).toBeNull();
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
      () => api.uploadPhoto(AVATAR, new ArrayBuffer(1), 'image/png', { overwrite: true }),
      () => api.removePhotos([AVATAR]),
      () => api.signedPhotoUrl(AVATAR, 3600),
      () => api.photoVersion(AVATAR),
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
      emergencyPhone: '3109876543',
      documentType: DocumentType.citizenId,
      documentNumber: '1.020.304.050',
    });
    expect(sent().map((p) => p.body)).toEqual([
      {
        fecha_nacimiento: '1998-04-17',
        tipo_documento: 'cc',
        numero_documento: '1020304050',
        telefono: '3104567890',
        celular_emergencia: '3109876543',
      },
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
          emergencyPhone: '3109876543',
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

  test('foto nueva sobre una de antes de 0020: pisa `<uid>/avatar`, guarda la ruta y RECIÉN ENTONCES borra la vieja', async () => {
    const { repo, sent } = await setup((p) => {
      if (isProfiles(p) && p.method === 'GET') return { body: fullRow };
      if (isProfiles(p) && p.method === 'PATCH') return { body: { ...fullRow, ...(p.body as object) } };
      if (p.method === 'POST' && p.path === objectPath(AVATAR)) return { body: { Key: 'k', Id: 'o1' } };
      if (p.method === 'DELETE') return { body: [] };
      return undefined;
    });
    const profile = await repo.uploadPhoto({ bytes: new ArrayBuffer(4), contentType: 'image/jpeg' });
    expect(steps(sent())).toEqual([
      'GET /rest/v1/profiles',
      `POST ${objectPath(AVATAR)}`,
      'PATCH /rest/v1/profiles',
      `DELETE /storage/v1/object/${PROFILE_PHOTOS_BUCKET}`,
    ]);
    expect(sent()[1]!.headers['x-upsert']).toBe('true');
    expect(sent()[2]!.body).toEqual({ foto_path: AVATAR });
    expect(sent()[3]!.body).toEqual({ prefixes: [`${UID}/100.jpg`] });
    expect(profile.photoPath).toBe(AVATAR);
  });

  test('con el avatar ya guardado: solo lo pisa (sin PATCH de la fila ni DELETE)', async () => {
    const { repo, sent } = await setup((p) => {
      if (isProfiles(p) && p.method === 'GET') return { body: { ...fullRow, foto_path: AVATAR } };
      if (p.method === 'POST' && p.path === objectPath(AVATAR)) return { body: { Key: 'k', Id: 'o1' } };
      return undefined;
    });
    const profile = await repo.uploadPhoto({ bytes: new ArrayBuffer(4), contentType: 'image/png' });
    expect(steps(sent())).toEqual(['GET /rest/v1/profiles', `POST ${objectPath(AVATAR)}`]);
    expect(sent()[1]!.headers['x-upsert']).toBe('true');
    expect(profile.photoPath).toBe(AVATAR);
  });

  test('si la BD rechaza la ruta (FOTO_PATH_INVALIDO), no se borra nada: ni la foto vieja ni el avatar recién subido', async () => {
    const { repo, sent } = await setup((p) => {
      if (isProfiles(p) && p.method === 'GET') return { body: fullRow };
      if (isProfiles(p) && p.method === 'PATCH') return { status: 400, body: postgrestErrorBody('FOTO_PATH_INVALIDO') };
      if (p.method === 'POST') return { body: { Key: 'k', Id: 'o1' } };
      if (p.method === 'DELETE') return { body: [] };
      return undefined;
    });
    const e = await capture<PostgrestError>(() => repo.uploadPhoto({ bytes: new ArrayBuffer(4), contentType: 'image/jpeg' }));
    expect(e.message).toBe('FOTO_PATH_INVALIDO');
    expect(sent().filter((p) => p.method === 'DELETE')).toEqual([]);
  });

  test('si la subida falla, no se toca la fila ni la foto anterior', async () => {
    const { repo, sent } = await setup((p) => {
      if (isProfiles(p) && p.method === 'GET') return { body: fullRow };
      if (p.method === 'POST') return { status: 413, body: { statusCode: '413', error: 'Payload too large', message: 'The object exceeded the maximum allowed size' } };
      return undefined;
    });
    await expect(repo.uploadPhoto({ bytes: new ArrayBuffer(4), contentType: 'image/png' })).rejects.toThrow('maximum allowed size');
    expect(steps(sent())).toEqual(['GET /rest/v1/profiles', `POST ${objectPath(AVATAR)}`]);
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

  test('photo: firma por una hora (createSignedUrl(path, 3600)) y lee la versión; la clave es ruta + versión', async () => {
    const { repo, sent } = await setup((p) => {
      if (p.path === signPath(AVATAR)) return { body: { signedURL: `/object/sign/${PROFILE_PHOTOS_BUCKET}/${AVATAR}?token=t` } };
      if (p.path === infoPath(AVATAR)) return { body: infoBody(AVATAR, 'b3427858') };
      return undefined;
    });
    const photo = await repo.photo(AVATAR);
    expect(photo!.url).toMatch(/\/storage\/v1\/object\/sign\/profile-photos\/viajero-1\/avatar\?token=t$/);
    expect(photo!.cacheKey).toBe(`${AVATAR}#b3427858`);
    expect(steps(sent()).sort()).toEqual([`GET ${infoPath(AVATAR)}`, `POST ${signPath(AVATAR)}`]);
    expect(sent().find((p) => p.method === 'POST')!.body).toEqual({ expiresIn: 3600 });
  });

  test('`foto_path` apunta a un avatar que ya no existe (eliminación a medias, L8 pregunta 1): photo lanza y el VM muestra la inicial', async () => {
    // Storage responde 400 con `statusCode` 404 al firmar o leer un objeto que no existe.
    const notFound = { statusCode: '404', error: 'not_found', message: 'Object not found' };
    const { repo } = await setup((p) => (p.path.startsWith('/storage/') ? { status: 400, body: notFound } : undefined));
    const e = await capture<Error>(() => repo.photo(AVATAR));
    expect(e).toBeInstanceOf(Error);
    expect(e.message).toBe('Object not found');
  });

  test('pisar el avatar y volver a pedir la foto: firma de nuevo, y la versión nueva cambia la clave de caché', async () => {
    let version = 'b3427858';
    let token = 0;
    const { repo, sent } = await setup((p) => {
      if (isProfiles(p) && p.method === 'GET') return { body: { ...fullRow, foto_path: AVATAR } };
      if (p.method === 'POST' && p.path === objectPath(AVATAR)) {
        version = '131764ae'; // Storage deja una versión nueva en cada subida, con la misma ruta.
        return { body: { Key: 'k', Id: 'o1' } };
      }
      if (p.path === signPath(AVATAR)) return { body: { signedURL: `/object/sign/${PROFILE_PHOTOS_BUCKET}/${AVATAR}?token=t${++token}` } };
      if (p.path === infoPath(AVATAR)) return { body: infoBody(AVATAR, version) };
      return undefined;
    });
    const before = await repo.photo(AVATAR);
    const saved = await repo.uploadPhoto({ bytes: new ArrayBuffer(4), contentType: 'image/jpeg' });
    const after = await repo.photo(saved.photoPath);
    expect(saved.photoPath).toBe(AVATAR);
    expect(sent().filter((p) => p.path === signPath(AVATAR))).toHaveLength(2);
    expect(after!.url).not.toBe(before!.url);
    expect([before!.cacheKey, after!.cacheKey]).toEqual([`${AVATAR}#b3427858`, `${AVATAR}#131764ae`]);
  });

  /**
   * Storage falso con el avatar de V: cada subida deja otra versión y guarda el Cache-Control que
   * mandó el cliente (o [storedCacheControl], para un objeto subido antes del arreglo), y `info`
   * responde con ese Cache-Control, como el Storage real (comprobado en local: `max-age=60` en `info`).
   */
  function storageWithAvatar({ storedCacheControl }: { storedCacheControl?: string } = {}): Handler {
    let version = 0;
    let cacheControl = 'max-age=3600';
    let token = 0;
    return (p) => {
      if (isProfiles(p) && p.method === 'GET') return { body: { ...fullRow, foto_path: AVATAR } };
      if (p.method === 'POST' && p.path === objectPath(AVATAR)) {
        version++;
        cacheControl = storedCacheControl ?? p.headers['cache-control'] ?? 'max-age=3600';
        return { body: { Key: 'k', Id: 'o1' } };
      }
      if (p.path === signPath(AVATAR)) return { body: { signedURL: `/object/sign/${PROFILE_PHOTOS_BUCKET}/${AVATAR}?token=t${++token}` } };
      if (p.method === 'GET' && p.path === infoPath(AVATAR)) {
        return { body: infoBody(AVATAR, `v${version}`), headers: { 'cache-control': cacheControl } };
      }
      return undefined;
    };
  }

  test('con la caché HTTP del teléfono (OkHttp): pisar el avatar y pedir la foto enseguida da la versión NUEVA', async () => {
    const { repo, sent } = await setup(storageWithAvatar(), { httpCache: true });
    await repo.uploadPhoto({ bytes: new ArrayBuffer(4), contentType: 'image/jpeg' }); // foto A
    const before = await repo.photo(AVATAR);
    await repo.uploadPhoto({ bytes: new ArrayBuffer(5), contentType: 'image/jpeg' }); // foto B, segundos después
    const after = await repo.photo(AVATAR);

    expect(before!.cacheKey).toBe(`${AVATAR}#v1`);
    expect(after!.cacheKey).toBe(`${AVATAR}#v2`);
    // La segunda lectura de la versión llegó al servidor: no salió de la caché del teléfono.
    expect(sent().filter((p) => p.path === infoPath(AVATAR))).toHaveLength(2);
  });

  test('control: con un avatar guardado con max-age=60 (lo de antes del arreglo) la caché da la versión vieja, como en el dispositivo', async () => {
    const { repo, sent } = await setup(storageWithAvatar({ storedCacheControl: 'max-age=60' }), { httpCache: true });
    await repo.uploadPhoto({ bytes: new ArrayBuffer(4), contentType: 'image/jpeg' });
    const before = await repo.photo(AVATAR);
    await repo.uploadPhoto({ bytes: new ArrayBuffer(5), contentType: 'image/jpeg' });
    const after = await repo.photo(AVATAR);

    expect(after!.cacheKey).toBe(before!.cacheKey); // la foto A otra vez
    expect(sent().filter((p) => p.path === infoPath(AVATAR))).toHaveLength(1);
  });

  test('photo: si la info falla, la clave es la URL firmada (nunca la de una foto vieja)', async () => {
    const { repo } = await setup((p) => {
      if (p.path === signPath(AVATAR)) return { body: { signedURL: `/object/sign/${PROFILE_PHOTOS_BUCKET}/${AVATAR}?token=t` } };
      if (p.path === infoPath(AVATAR)) return { status: 404, body: { statusCode: '404', error: 'not_found', message: 'Object not found' } };
      return undefined;
    });
    const photo = await repo.photo(AVATAR);
    expect(photo!.cacheKey).toBe(photo!.url);
  });
});
