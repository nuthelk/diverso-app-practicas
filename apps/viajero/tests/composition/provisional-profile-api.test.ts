import { ProvisionalProfileApi } from '@/composition/provisional-profile-api';
import { ProfileRepository } from '@/core/data/repositories/profile-repository';
import { StateError } from '@/core/errors/programming-errors';
import { DocumentType } from '@/core/models/enums';
import { localDate } from '@/core/utils/dates';

import { capture } from '../support/errors';
import { createFakeSupabase, fakeSession, type Responder } from '../support/fake-supabase';

/**
 * Adaptador provisional de `ProfileApi` mientras no exista la migración 0019 (T19): lee la fila de
 * `profiles` como hoy (`select=*`, sin pedir columnas nuevas) y no escribe nada. Si la fila todavía
 * no trae las columnas del viajero, el perfil «no se puede leer» como perfil de viajero: así el
 * checkout no bloquea el pago (perfil ilegible ≠ faltan datos, OK-8) en una base sin 0019.
 */

const todayRow = { id: 'viajero-1', rol: 'viajero', nombre: 'Ana', telefono: '3104567890', created_at: '2026-11-02T14:30:00+00:00' };

function setup(row: Record<string, unknown> = todayRow) {
  const responder: Responder = (p) => {
    if (p.path === '/auth/v1/token') return { body: fakeSession('viajero-1') };
    if (p.path === '/rest/v1/profiles') return { body: row };
    return { status: 204 };
  };
  const { client, requests } = createFakeSupabase(responder);
  const api = new ProvisionalProfileApi({ client });
  return { client, requests, api, repo: new ProfileRepository({ api }) };
}

const signIn = (client: ReturnType<typeof setup>['client']) =>
  client.auth.signInWithPassword({ email: 'ana@diverso.test', password: 'x' });

test('sin sesión no hay usuario', async () => {
  const { api } = setup();
  expect(await api.currentUserId()).toBeNull();
});

test('lee la fila como hoy: `select=*` del usuario con sesión, sin nombrar columnas nuevas', async () => {
  const { client, requests, api } = setup({ ...todayRow, tipo_documento: null });
  await signIn(client);
  expect(await api.currentUserId()).toBe('viajero-1');
  await api.profile('viajero-1');
  const query = requests.find((p) => p.path === '/rest/v1/profiles')!;
  expect(query.method).toBe('GET');
  expect(query.params['select']).toEqual(['*']);
  expect(query.params['id']).toEqual(['eq.viajero-1']);
});

test('sin las columnas de 0019 en la fila: el perfil de viajero no se puede leer (StateError)', async () => {
  const { client, repo } = setup();
  await signIn(client);
  const e = await capture(() => repo.current());
  expect(e).toBeInstanceOf(StateError);
  expect((e as Error).message).toMatch(/0019/);
});

test('con las columnas (base ya migrada) el perfil se lee normal', async () => {
  const { client, repo } = setup({
    ...todayRow,
    fecha_nacimiento: '1998-04-17',
    tipo_documento: 'cc',
    numero_documento: '1020304050',
    foto_path: null,
  });
  await signIn(client);
  const profile = await repo.current();
  expect(profile.hasTravelerDetails).toBe(true);
  expect(profile.documentType).toBe(DocumentType.citizenId);
});

test('no escribe nada todavía: guardar, subir, borrar y firmar fallan sin tocar el servidor', async () => {
  const { client, requests, api, repo } = setup();
  await signIn(client);
  const before = requests.length;
  const failures = await Promise.all([
    capture(() =>
      repo.updateTravelerDetails({
        birthDate: localDate(1998, 4, 17),
        phone: '3104567890',
        documentType: DocumentType.citizenId,
        documentNumber: '1020304050',
      }),
    ),
    capture(() => api.updateProfile('viajero-1', { nombre: 'Ana' })),
    capture(() => api.uploadPhoto('viajero-1/1.jpg', new ArrayBuffer(1), 'image/jpeg')),
    capture(() => api.removePhotos(['viajero-1/1.jpg'])),
    capture(() => api.signedPhotoUrl('viajero-1/1.jpg', 3600)),
  ]);
  for (const e of failures) expect(e).toBeInstanceOf(StateError);
  expect(requests.slice(before).filter((p) => p.path !== '/auth/v1/user')).toEqual([]);
});
