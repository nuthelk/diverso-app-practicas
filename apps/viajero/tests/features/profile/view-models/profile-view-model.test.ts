import { act, renderHook } from '@testing-library/react-native';

import { Profile, StateError, UserRole } from '@/core';
import type { PhotoPicker, PhotoSource, PickedPhoto, PickPhotoResult } from '@/features/profile/photo-picker';
import {
  CAMERA_DENIED_MESSAGE,
  DEFAULT_NAME,
  initialOf,
  PHOTO_REMOVE_ERROR,
  PHOTO_UPLOAD_ERROR,
  SAVE_ERROR,
  useProfileViewModel,
  type SaveResult,
} from '@/features/profile/view-models/useProfileViewModel';

import { FakeAuth } from '../../../support/fake-auth';
import { FakeProfileRepository, photoCacheKey, signedPhotoUrl, testProfile } from '../../../support/fake-profile-repository';
import { createGate } from '../../../support/gate';

/**
 * `useProfileViewModel` con `FakeAuth`, `FakeProfileRepository` y una cámara/galería de mentira.
 *
 * Dos fuentes (T18; T19 las conserva, L22): lo básico (nombre, teléfono, alta) sale de
 * `auth.currentProfile()`, que funciona con y sin 0019; el perfil de VIAJERO (`profiles.current()`:
 * datos completos y foto) puede no leerse (sin red, o una base sin 0019): entonces la pantalla se ve
 * igual, con la inicial y SIN el aviso «Completa tus datos» (no sabemos si faltan).
 *
 * «Editar perfil» trabaja sobre un borrador: nada toca el perfil hasta «Guardar cambios».
 *
 * Diferencia con Dart: supabase-js no da el correo de forma síncrona (`currentUserEmail()` es una
 * promesa), así que el VM lo lee en `load()`, aparte del perfil (si el perfil falla, el correo
 * igual se ve).
 */

const PICKED: PickedPhoto = { uri: 'file:///cache/ImagePicker/nueva.jpg', contentType: 'image/jpeg' };
const BYTES = new Uint8Array([1, 2, 3]).buffer as ArrayBuffer;

/** Cámara y galería de mentira: devuelve [next] (o lo lanza si es un error) y anota todo. */
class FakePhotoPicker implements PhotoPicker {
  next: PickPhotoResult | Error = { status: 'canceled' };
  readFailure: unknown = null;
  readonly picks: PhotoSource[] = [];
  readonly reads: string[] = [];

  async pick(source: PhotoSource): Promise<PickPhotoResult> {
    this.picks.push(source);
    if (this.next instanceof Error) throw this.next;
    return this.next;
  }

  async read(photo: PickedPhoto): Promise<ArrayBuffer> {
    this.reads.push(photo.uri);
    if (this.readFailure !== null) throw this.readFailure;
    return BYTES;
  }
}

let auth: FakeAuth;
let profiles: FakeProfileRepository;
let picker: FakePhotoPicker;

beforeEach(() => {
  auth = new FakeAuth();
  profiles = new FakeProfileRepository();
  picker = new FakePhotoPicker();
});
afterEach(() => jest.restoreAllMocks());

async function setup() {
  const loadingStates: boolean[] = [];
  const r = await renderHook(() => {
    const vm = useProfileViewModel({ auth, profiles }, { photoPicker: picker });
    if (loadingStates[loadingStates.length - 1] !== vm.loading) loadingStates.push(vm.loading);
    return vm;
  });
  return { ...r, loadingStates };
}

/** Montado y con el perfil cargado. */
async function loaded() {
  const r = await setup();
  await act(() => r.result.current.load());
  return r;
}

/** Abre «Editar perfil». */
async function editing() {
  const r = await loaded();
  await act(async () => r.result.current.openEdit());
  return r;
}

async function save(r: Awaited<ReturnType<typeof setup>>): Promise<SaveResult> {
  let outcome: SaveResult = null;
  await act(async () => {
    outcome = await r.result.current.save();
  });
  return outcome;
}

async function pick(r: Awaited<ReturnType<typeof setup>>, source: PhotoSource) {
  await act(() => r.result.current.pickPhoto(source));
}

/** Lo que se escribió en `console.warn`, en una sola cadena. */
function warnings(spy: jest.SpyInstance): string {
  return spy.mock.calls.map((args) => args.map(String).join(' ')).join('\n');
}

describe('carga', () => {
  test('antes de cargar: cargando, «Viajero» con inicial V', async () => {
    const { result } = await setup();
    expect(result.current.loading).toBe(true);
    expect(result.current.profile).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.name).toBe('Viajero');
    expect(DEFAULT_NAME).toBe('Viajero');
    expect(result.current.initial).toBe('V');
    expect(result.current.showDetailsNotice).toBe(false);
  });

  test('éxito: cargando → perfil con su nombre, su inicial en mayúscula y el correo de la sesión', async () => {
    auth.profile = new Profile({ id: 'u', role: UserRole.traveler, name: 'ana' });
    const { result, loadingStates } = await setup();

    await act(() => result.current.load());

    expect(loadingStates).toEqual([true, false]);
    expect(result.current.name).toBe('ana');
    expect(result.current.initial).toBe('A');
    expect(result.current.email).toBe('ana@correo.test');
    expect(result.current.error).toBeNull();
    expect(auth.profileLoads).toBe(1);
    expect(profiles.reads).toBe(1);
  });

  test('lo básico sale de la sesión: el teléfono con +57 y «Viajero desde» en hora de Bogotá', async () => {
    auth.profile = testProfile({ phone: '3104567890', createdAt: new Date('2026-12-01T03:30:00Z') });
    const { result } = await loaded();

    expect(result.current.phone).toBe('+57 310 456 7890');
    expect(result.current.travelerSince).toBe('Viajero desde noviembre de 2026');
  });

  test('sin teléfono ni fecha de alta: null (la vista no los inventa)', async () => {
    auth.profile = new Profile({ id: 'u', role: UserRole.traveler, name: 'Ana' });
    const { result } = await loaded();
    expect(result.current.phone).toBeNull();
    expect(result.current.travelerSince).toBeNull();
  });

  test('nombre vacío: la inicial es V (no se rompe)', async () => {
    auth.profile = new Profile({ id: 'u', role: UserRole.traveler, name: '' });
    const { result } = await loaded();
    expect(result.current.initial).toBe('V');
  });

  test('la inicial es la primera letra completa, aunque sea un emoji (sin partir el carácter)', async () => {
    auth.profile = new Profile({ id: 'u', role: UserRole.traveler, name: '😀 Ana' });
    const { result } = await loaded();
    expect(result.current.initial).toBe('😀');
  });

  test('initialOf: grafema completo (emoji con tono de piel, letra con tilde combinada) y mayúscula', () => {
    expect(initialOf('👍🏽 Ana')).toBe('👍🏽');
    expect(initialOf('émile')).toBe('É');
    expect(initialOf('ñandú')).toBe('Ñ');
    expect(initialOf('')).toBe('V');
  });

  test('sin correo en la sesión, el correo es vacío', async () => {
    auth.email = null;
    const { result } = await loaded();
    expect(result.current.email).toBe('');
  });

  test('si ni la sesión ni el perfil de viajero se leen: `error`, sigue «Viajero» (con el correo) y reintentar lo limpia', async () => {
    auth.profileFailure = new Error('sin red');
    profiles.failure = new Error('sin red');
    const { result } = await loaded();

    expect(result.current.error).toBe('No pudimos cargar tu perfil.');
    expect(result.current.loading).toBe(false);
    expect(result.current.profile).toBeNull();
    expect(result.current.name).toBe('Viajero');
    expect(result.current.email).toBe('ana@correo.test');

    auth.profileFailure = null;
    profiles.failure = null;
    await act(() => result.current.load());

    expect(result.current.error).toBeNull();
    expect(result.current.name).toBe('Ana');
  });

  test('si solo falla la sesión, se muestra el perfil de viajero', async () => {
    auth.profileFailure = new Error('sin red');
    profiles.profile = testProfile({ name: 'Bea' });
    const { result } = await loaded();
    expect(result.current.error).toBeNull();
    expect(result.current.name).toBe('Bea');
  });

  test('desmontada: una carga que termina después no avisa a nadie ni lanza', async () => {
    auth.profileGate = createGate();
    const { result, unmount } = await setup();
    let loadPromise!: Promise<void>;
    await act(async () => {
      loadPromise = result.current.load();
    });
    await unmount();
    auth.profileGate.resolve();

    await expect(loadPromise).resolves.toBeUndefined();
  });
});

describe('aviso «Completa tus datos»', () => {
  test('el perfil de viajero sin los datos del paso 2: se muestra', async () => {
    profiles.profile = testProfile({ withDetails: false });
    const { result } = await loaded();
    expect(result.current.showDetailsNotice).toBe(true);
  });

  test('con los datos: no', async () => {
    const { result } = await loaded();
    expect(result.current.showDetailsNotice).toBe(false);
  });

  test('perfil de viajero ilegible (base sin 0019): la pantalla no se rompe, no hay aviso ni error y se registra solo el tipo', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    auth.profile = testProfile({ withDetails: false, name: 'Ana' });
    profiles.failure = new StateError('fila 1020304050 sin columnas');
    const { result } = await loaded();

    expect(result.current.error).toBeNull();
    expect(result.current.name).toBe('Ana');
    expect(result.current.showDetailsNotice).toBe(false);
    expect(result.current.photoUrl).toBeNull();
    expect(warnings(warn)).toContain('StateError');
    expect(warnings(warn)).not.toContain('1020304050');
  });
});

describe('foto', () => {
  test('con foto: la URL firmada de su ruta, y la clave de caché del repositorio (ruta + versión del objeto)', async () => {
    profiles.profile = testProfile({ photoPath: 'viajero-1/avatar' });
    const { result } = await loaded();
    expect(result.current.photoUrl).toBe(signedPhotoUrl('viajero-1/avatar'));
    expect(result.current.photoKey).toBe(photoCacheKey('viajero-1/avatar', 1));
  });

  test('volver a cargar sin cambios de foto (otra URL firmada) mantiene la clave: la caché no vuelve a bajarla', async () => {
    profiles.profile = testProfile({ photoPath: 'viajero-1/avatar' });
    const { result } = await loaded();
    await act(() => result.current.load());
    expect(profiles.signedPaths).toEqual(['viajero-1/avatar', 'viajero-1/avatar']);
    expect(result.current.photoKey).toBe(photoCacheKey('viajero-1/avatar', 1));
  });

  test('una foto de antes de 0020 (`<id>/<timestamp>.jpg`) se sigue mostrando', async () => {
    profiles.profile = testProfile({ photoPath: 'viajero-1/7.jpg' });
    const { result } = await loaded();
    expect(result.current.photoUrl).toBe(signedPhotoUrl('viajero-1/7.jpg'));
    expect(result.current.photoKey).toBe(photoCacheKey('viajero-1/7.jpg', 1));
  });

  test('si no se puede firmar la URL: sin foto (la inicial) y sin error', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    profiles.profile = testProfile({ photoPath: 'viajero-1/7.jpg' });
    profiles.photoUrlFailure = new StateError('sin 0019');
    const { result } = await loaded();
    expect(result.current.photoUrl).toBeNull();
    expect(result.current.error).toBeNull();
  });
});

describe('borrador de «Editar perfil»', () => {
  test('abrir lo llena con el perfil (el teléfono con la máscara del campo)', async () => {
    auth.profile = testProfile({ name: 'Ana Gómez', phone: '3104567890' });
    const { result } = await editing();

    expect(result.current.edit).toMatchObject({ open: true, name: 'Ana Gómez', phone: '310 456 7890', message: null, saving: false });
  });

  test('escribir no toca el perfil hasta guardar', async () => {
    auth.profile = testProfile({ name: 'Ana', phone: '3104567890' });
    const { result } = await editing();

    await act(async () => {
      result.current.setDraftName('Beatriz');
      result.current.setDraftPhone('3001234567');
    });

    expect(result.current.edit.name).toBe('Beatriz');
    expect(result.current.edit.phone).toBe('300 123 4567');
    expect(result.current.edit.initial).toBe('B');
    expect(result.current.name).toBe('Ana');
    expect(result.current.phone).toBe('+57 310 456 7890');
    expect(profiles.savedBasics).toEqual([]);
  });

  test('«Cancelar» descarta el borrador: al volver a abrir está lo guardado', async () => {
    const { result } = await editing();
    await act(async () => result.current.setDraftName('Beatriz'));
    await act(async () => result.current.cancelEdit());

    expect(result.current.edit.open).toBe(false);
    expect(result.current.name).toBe('Ana');
    await act(async () => result.current.openEdit());
    expect(result.current.edit.name).toBe('Ana');
    expect(profiles.savedBasics).toEqual([]);
  });

  test('guardar: escribe nombre (sin espacios de más) y celular, cierra y el perfil cambia', async () => {
    auth.profile = testProfile({ name: 'Ana', phone: '3104567890' });
    const r = await editing();
    await act(async () => {
      r.result.current.setDraftName('  Beatriz Ruiz ');
      r.result.current.setDraftPhone('3001234567');
    });

    expect(await save(r)).toBe('saved');

    expect(profiles.savedBasics).toEqual([{ name: 'Beatriz Ruiz', phone: '3001234567' }]);
    expect(r.result.current.edit.open).toBe(false);
    expect(r.result.current.name).toBe('Beatriz Ruiz');
    expect(r.result.current.phone).toBe('+57 300 123 4567');
    expect(r.result.current.avatarPop).toBe(1);
  });

  test('con el nombre vacío se conserva el anterior', async () => {
    auth.profile = testProfile({ name: 'Ana', phone: '3104567890' });
    const r = await editing();
    await act(async () => {
      r.result.current.setDraftName('   ');
      r.result.current.setDraftPhone('3001234567');
    });

    expect(await save(r)).toBe('saved');
    expect(profiles.savedBasics).toEqual([{ name: 'Ana', phone: '3001234567' }]);
    expect(r.result.current.name).toBe('Ana');
  });

  test('sin cambios: cierra sin escribir nada', async () => {
    auth.profile = testProfile({ name: 'Ana', phone: '3104567890' });
    const r = await editing();
    await act(async () => r.result.current.setDraftName(''));

    expect(await save(r)).toBe('unchanged');
    expect(profiles.savedBasics).toEqual([]);
    expect(r.result.current.edit.open).toBe(false);
    expect(r.result.current.avatarPop).toBe(0);
  });

  test('borrar el celular lo guarda vacío (null)', async () => {
    auth.profile = testProfile({ phone: '3104567890' });
    const r = await editing();
    await act(async () => r.result.current.setDraftPhone(''));

    expect(await save(r)).toBe('saved');
    expect(profiles.savedBasics).toEqual([{ name: 'Ana', phone: null }]);
    expect(r.result.current.phone).toBeNull();
  });

  test('un celular inválido no se envía: el aviso va en el campo y la hoja sigue abierta', async () => {
    const r = await editing();
    await act(async () => r.result.current.setDraftPhone('12345'));

    expect(await save(r)).toBe('failed');
    expect(r.result.current.edit.phoneError).toBe('Escribe un celular de 10 dígitos que empiece por 3.');
    expect(r.result.current.edit.open).toBe(true);
    expect(profiles.savedBasics).toEqual([]);

    await act(async () => r.result.current.setDraftPhone('3001234567'));
    expect(r.result.current.edit.phoneError).toBeNull();
  });

  test('si guardar falla: mensaje amable en la hoja, el borrador se queda y el perfil no cambia (sin datos en el registro)', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    profiles.saveFailure = new StateError('Ana 3001234567');
    const r = await editing();
    await act(async () => r.result.current.setDraftName('Beatriz'));

    expect(await save(r)).toBe('failed');

    expect(r.result.current.edit).toMatchObject({ open: true, name: 'Beatriz', message: SAVE_ERROR, saving: false });
    expect(SAVE_ERROR).toBe('No pudimos guardar los cambios. Revisa tu conexión e intenta de nuevo.');
    expect(r.result.current.name).toBe('Ana');
    expect(warnings(warn)).toContain('StateError');
    expect(warnings(warn)).not.toContain('3001234567');
  });

  test('mientras guarda: `saving`, un segundo «Guardar» y «Cancelar» se ignoran', async () => {
    const r = await editing();
    await act(async () => r.result.current.setDraftName('Beatriz'));
    profiles.gate = createGate();

    let first!: Promise<SaveResult>;
    let second!: Promise<SaveResult>;
    await act(async () => {
      first = r.result.current.save();
      second = r.result.current.save();
    });
    expect(r.result.current.edit.saving).toBe(true);
    await act(async () => r.result.current.cancelEdit());
    expect(r.result.current.edit.open).toBe(true);

    await act(async () => {
      profiles.gate!.resolve();
      await first;
    });
    expect(await first).toBe('saved');
    expect(await second).toBeNull();
    expect(profiles.savedBasics).toHaveLength(1);
  });
});

describe('foto en el borrador', () => {
  test('si se cancela la cámara o la galería, no cambia nada', async () => {
    profiles.profile = testProfile({ photoPath: 'viajero-1/7.jpg' });
    const r = await editing();
    const before = r.result.current.edit;

    await pick(r, 'library');

    expect(picker.picks).toEqual(['library']);
    expect(r.result.current.edit).toEqual(before);
  });

  test('cancelar la segunda foto deja la primera que se eligió', async () => {
    const r = await editing();
    picker.next = { status: 'picked', photo: PICKED };
    await pick(r, 'camera');
    picker.next = { status: 'canceled' };
    await pick(r, 'library');

    expect(r.result.current.edit.photoUri).toBe(PICKED.uri);
  });

  test('la foto elegida se ve en la hoja (y hace pop), pero el perfil no cambia hasta guardar', async () => {
    profiles.profile = testProfile({ photoPath: 'viajero-1/7.jpg' });
    const r = await editing();
    picker.next = { status: 'picked', photo: PICKED };

    await pick(r, 'camera');

    expect(r.result.current.edit).toMatchObject({ photoUri: PICKED.uri, hasPhoto: true, pop: 1, message: null });
    expect(r.result.current.photoUrl).toBe(signedPhotoUrl('viajero-1/7.jpg'));
    expect(profiles.uploads).toEqual([]);
  });

  test('guardar con foto nueva: lee los bytes, la sube con su tipo y el avatar pasa a la URL nueva', async () => {
    const r = await editing();
    picker.next = { status: 'picked', photo: PICKED };
    await pick(r, 'library');

    expect(await save(r)).toBe('saved');

    expect(picker.reads).toEqual([PICKED.uri]);
    expect(profiles.uploads).toEqual(['image/jpeg']);
    expect(profiles.uploadedBytes).toEqual([BYTES]);
    expect(profiles.savedBasics).toEqual([]); // el nombre y el celular no cambiaron
    expect(r.result.current.photoUrl).toBe(signedPhotoUrl('viajero-1/avatar'));
    expect(r.result.current.photoKey).toBe(photoCacheKey('viajero-1/avatar', 2));
    expect(r.result.current.edit.open).toBe(false);
    expect(r.result.current.avatarPop).toBe(1);
  });

  test('pisar el avatar (la ruta no cambia): pide otra URL firmada y la clave de caché cambia, así se ve la foto nueva', async () => {
    profiles.profile = testProfile({ photoPath: 'viajero-1/avatar' });
    const r = await editing();
    const before = r.result.current.photoKey;
    expect(before).toBe(photoCacheKey('viajero-1/avatar', 1));
    picker.next = { status: 'picked', photo: PICKED };
    await pick(r, 'camera');

    expect(await save(r)).toBe('saved');

    expect(profiles.profile.photoPath).toBe('viajero-1/avatar');
    // Una firma al cargar y otra DESPUÉS de subir (no se reusa la URL de antes).
    expect(profiles.signedPaths).toEqual(['viajero-1/avatar', 'viajero-1/avatar']);
    expect(r.result.current.photoKey).toBe(photoCacheKey('viajero-1/avatar', 2));
    expect(r.result.current.photoKey).not.toBe(before);

    // Y otra vez: cada foto nueva, otra clave.
    await act(async () => r.result.current.openEdit());
    await pick(r, 'library');
    expect(await save(r)).toBe('saved');
    expect(r.result.current.photoKey).toBe(photoCacheKey('viajero-1/avatar', 3));
  });

  test('si la URL nueva no se puede firmar, el avatar usa la foto local recién subida (con su propia clave)', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const r = await editing();
    picker.next = { status: 'picked', photo: PICKED };
    await pick(r, 'library');
    profiles.photoUrlFailure = new Error('sin red');

    expect(await save(r)).toBe('saved');
    expect(r.result.current.photoUrl).toBe(PICKED.uri);
    expect(r.result.current.photoKey).toBe(PICKED.uri);
  });

  test('un error de subida no borra la foto anterior: el aviso va en la hoja y la foto elegida se queda', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    profiles.profile = testProfile({ photoPath: 'viajero-1/7.jpg' });
    profiles.photoFailure = new StateError('Los datos del viajero llegan con la migración 0019 (T19).');
    const r = await editing();
    picker.next = { status: 'picked', photo: PICKED };
    await pick(r, 'library');

    expect(await save(r)).toBe('failed');

    expect(profiles.profile.photoPath).toBe('viajero-1/7.jpg');
    expect(r.result.current.photoUrl).toBe(signedPhotoUrl('viajero-1/7.jpg'));
    expect(r.result.current.edit).toMatchObject({ open: true, photoUri: PICKED.uri, message: PHOTO_UPLOAD_ERROR });
    expect(PHOTO_UPLOAD_ERROR).toBe('No pudimos subir la foto. Tu foto anterior sigue igual.');
  });

  test('si el archivo ya no se puede leer, tampoco se sube ni se toca la anterior', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    profiles.profile = testProfile({ photoPath: 'viajero-1/7.jpg' });
    const r = await editing();
    picker.next = { status: 'picked', photo: PICKED };
    await pick(r, 'library');
    picker.readFailure = new Error('ENOENT');

    expect(await save(r)).toBe('failed');
    expect(profiles.uploads).toEqual([]);
    expect(r.result.current.edit.message).toBe(PHOTO_UPLOAD_ERROR);
    expect(r.result.current.photoUrl).toBe(signedPhotoUrl('viajero-1/7.jpg'));
  });

  test('con los datos guardados y la foto fallida: el perfil ya muestra el nombre nuevo y reintentar solo sube la foto', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const r = await editing();
    await act(async () => r.result.current.setDraftName('Beatriz'));
    picker.next = { status: 'picked', photo: PICKED };
    await pick(r, 'library');
    profiles.photoFailure = new Error('sin red');

    expect(await save(r)).toBe('failed');
    expect(r.result.current.name).toBe('Beatriz');
    expect(profiles.savedBasics).toHaveLength(1);

    profiles.photoFailure = null;
    expect(await save(r)).toBe('saved');
    expect(profiles.savedBasics).toHaveLength(1);
    expect(profiles.uploads).toEqual(['image/jpeg']);
  });

  test('con el permiso de cámara negado aparece un mensaje y la foto no cambia', async () => {
    const r = await editing();
    picker.next = { status: 'denied' };

    await pick(r, 'camera');

    expect(r.result.current.edit.message).toBe(CAMERA_DENIED_MESSAGE);
    expect(CAMERA_DENIED_MESSAGE).toBe('Para tomar la foto, permite el acceso a la cámara en los ajustes del teléfono.');
    expect(r.result.current.edit.hasPhoto).toBe(false);
  });

  test('elegir otra fuente limpia el aviso anterior: cámara negada y luego la galería cancelada, sin aviso', async () => {
    const r = await editing();
    picker.next = { status: 'denied' };
    await pick(r, 'camera');
    expect(r.result.current.edit.message).toBe(CAMERA_DENIED_MESSAGE);

    picker.next = { status: 'canceled' };
    await pick(r, 'library');

    expect(r.result.current.edit.message).toBeNull();
    expect(r.result.current.edit.hasPhoto).toBe(false);
  });

  test('si la cámara no abre (sin cámara) o el formato no sirve: un mensaje', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const r = await editing();
    picker.next = new Error('Camera not available');
    await pick(r, 'camera');
    expect(r.result.current.edit.message).toBe('No pudimos abrir la cámara. Intenta de nuevo.');

    picker.next = new Error('Activity destroyed');
    await pick(r, 'library');
    expect(r.result.current.edit.message).toBe('No pudimos abrir tu galería. Intenta de nuevo.');

    picker.next = { status: 'unsupported' };
    await pick(r, 'library');
    expect(r.result.current.edit.message).toBe('Esa foto no tiene un formato compatible. Elige una JPG, PNG o WebP.');
  });

  test('«Quitar foto»: el borrador queda sin foto y, al guardar, se quita', async () => {
    profiles.profile = testProfile({ photoPath: 'viajero-1/7.jpg' });
    const r = await editing();
    expect(r.result.current.edit.hasPhoto).toBe(true);
    expect(r.result.current.edit.photoUri).toBe(signedPhotoUrl('viajero-1/7.jpg'));

    await act(async () => r.result.current.removePhoto());
    expect(r.result.current.edit).toMatchObject({ hasPhoto: false, photoUri: null });
    expect(r.result.current.photoUrl).toBe(signedPhotoUrl('viajero-1/7.jpg'));
    expect(profiles.photoRemovals).toBe(0);

    expect(await save(r)).toBe('saved');
    expect(profiles.photoRemovals).toBe(1);
    expect(r.result.current.photoUrl).toBeNull();
    expect(r.result.current.photoKey).toBeNull();
  });

  test('quitar una foto recién elegida (sin foto guardada) vuelve a «sin cambios»', async () => {
    const r = await editing();
    picker.next = { status: 'picked', photo: PICKED };
    await pick(r, 'library');
    await act(async () => r.result.current.removePhoto());

    expect(await save(r)).toBe('unchanged');
    expect(profiles.photoRemovals).toBe(0);
    expect(profiles.uploads).toEqual([]);
  });

  test('si quitar la foto falla, la foto sigue y hay un mensaje', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    profiles.profile = testProfile({ photoPath: 'viajero-1/7.jpg' });
    profiles.photoFailure = new Error('sin red');
    const r = await editing();
    await act(async () => r.result.current.removePhoto());

    expect(await save(r)).toBe('failed');
    expect(r.result.current.edit.message).toBe(PHOTO_REMOVE_ERROR);
    expect(r.result.current.photoUrl).toBe(signedPhotoUrl('viajero-1/7.jpg'));
  });

  test('abrir de nuevo limpia el mensaje y la foto elegida', async () => {
    const r = await editing();
    picker.next = { status: 'denied' };
    await pick(r, 'camera');
    await act(async () => r.result.current.cancelEdit());
    await act(async () => r.result.current.openEdit());

    expect(r.result.current.edit).toMatchObject({ message: null, hasPhoto: false, photoUri: null });
  });
});

describe('cerrar sesión', () => {
  test('signOut: true y la sesión se cierra', async () => {
    const { result } = await setup();
    let ok: boolean | null = false;
    await act(async () => {
      ok = await result.current.signOut();
    });
    expect(ok).toBe(true);
    expect(await auth.currentUserId()).toBeNull();
  });

  test('signOut que falla: false, y la sesión sigue abierta', async () => {
    auth.signOutFailure = new Error('sin red');
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = await setup();

    let ok: boolean | null = true;
    await act(async () => {
      ok = await result.current.signOut();
    });
    expect(ok).toBe(false);
    expect(await auth.currentUserId()).toBe('viajero-1');
  });

  test('signOut: mientras cierra, `signingOut`; un segundo pedido no vuelve a llamar a signOut', async () => {
    const signOutGate = createGate();
    const signOut = jest.spyOn(auth, 'signOut').mockImplementation(() => signOutGate.promise);
    const { result } = await setup();
    expect(result.current.signingOut).toBe(false);

    let first!: Promise<boolean | null>;
    let second!: Promise<boolean | null>;
    await act(async () => {
      first = result.current.signOut();
      second = result.current.signOut();
    });

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(result.current.signingOut).toBe(true);

    await act(async () => {
      signOutGate.resolve();
      await first;
    });
    expect(await first).toBe(true);
    expect(await second).toBeNull(); // ignorado: no es un fallo que haya que avisar
    expect(result.current.signingOut).toBe(false);
  });
});
