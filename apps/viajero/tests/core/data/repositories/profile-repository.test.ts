import {
  ProfileRepository,
  PROFILE_PHOTO_TYPES,
  PROFILE_PHOTO_URL_SECONDS,
  profileAvatarPath,
  type ProfilePhotoType,
} from '@/core/data/repositories/profile-repository';
import type { ProfileApi } from '@/core/data/services/profile-api';
import { ArgumentError, StateError } from '@/core/errors/programming-errors';
import { DocumentType } from '@/core/models/enums';
import type { Row } from '@/core/models/row';
import { localDate, utcDate } from '@/core/utils/dates';

/**
 * `ProfileRepository` sobre una `ProfileApi` en memoria: el mapeo modelo ↔ columnas de `profiles`,
 * la ruta de la foto en `profile-photos` (UNA por viajero, `<id>/avatar`, migración 0020) y el orden
 * de subir / guardar / borrar. La `ProfileApi` real (`ProfileApiSupabase`, T19) se prueba con
 * `fake-supabase` en `tests/core/data/services/profile-api.test.ts`, también con este repositorio encima.
 */

const AVATAR = 'viajero-1/avatar';
/** Un nombre de antes de 0020 (`<id>/<timestamp>.<ext>`): se sigue leyendo y borrando. */
const LEGACY = 'viajero-1/100.jpg';

class MemoryProfileApi implements ProfileApi {
  userId: string | null = 'viajero-1';
  row: Row = { id: 'viajero-1', rol: 'viajero', nombre: 'Ana', telefono: null, foto_path: null };
  readonly calls: string[] = [];
  readonly updates: Row[] = [];
  readonly uploads: { path: string; bytes: ArrayBuffer; contentType: string; overwrite: boolean }[] = [];
  readonly removed: string[][] = [];
  /** Versión de cada objeto del bucket (la que da Storage); sin entrada, null. */
  readonly versions: Record<string, string> = {};
  updateFailure: unknown = null;
  versionFailure: unknown = null;

  async currentUserId() {
    return this.userId;
  }

  async profile(userId: string) {
    this.calls.push(`profile:${userId}`);
    return { ...this.row };
  }

  async updateProfile(userId: string, changes: Row) {
    this.calls.push(`update:${userId}`);
    if (this.updateFailure !== null) throw this.updateFailure;
    this.updates.push(changes);
    this.row = { ...this.row, ...changes };
    return { ...this.row };
  }

  async uploadPhoto(path: string, bytes: ArrayBuffer, contentType: string, { overwrite = false } = {}) {
    this.calls.push(`upload:${path}${overwrite ? ':pisa' : ''}`);
    this.uploads.push({ path, bytes, contentType, overwrite });
    // Como Storage: cada subida deja una versión nueva del objeto, aunque la ruta sea la misma.
    this.versions[path] = `subida-${this.uploads.length}`;
  }

  async removePhotos(paths: string[]) {
    this.calls.push(`remove:${paths.join(',')}`);
    this.removed.push(paths);
  }

  async signedPhotoUrl(path: string, expiresInSeconds: number) {
    this.calls.push(`sign:${path}:${expiresInSeconds}`);
    return `https://firmada.test/${path}?t=${expiresInSeconds}`;
  }

  async photoVersion(path: string) {
    this.calls.push(`version:${path}`);
    if (this.versionFailure !== null) throw this.versionFailure;
    return this.versions[path] ?? null;
  }
}

let api: MemoryProfileApi;
/** 27 de noviembre de 2026, 10:00 en Bogotá. */
const now = utcDate(2026, 11, 27, 15);
const repo = () => new ProfileRepository({ api, clock: () => now });

beforeEach(() => {
  api = new MemoryProfileApi();
});

describe('current', () => {
  test('lee la fila del usuario con sesión', async () => {
    api.row = { ...api.row, tipo_documento: 'pasaporte', numero_documento: 'AB123456' };
    const profile = await repo().current();
    expect(api.calls).toEqual(['profile:viajero-1']);
    expect(profile).toMatchObject({ id: 'viajero-1', name: 'Ana', documentType: DocumentType.passport, documentNumber: 'AB123456' });
  });

  test('sin sesión: StateError sin consultar', async () => {
    api.userId = null;
    await expect(repo().current()).rejects.toBeInstanceOf(StateError);
    expect(api.calls).toEqual([]);
  });
});

describe('updateTravelerDetails', () => {
  test('escribe las columnas de la BD (fecha ISO, tipo, número normalizado y celular) y devuelve el perfil nuevo', async () => {
    const profile = await repo().updateTravelerDetails({
      birthDate: localDate(1998, 4, 17),
      phone: '3104567890',
      emergencyPhone: '+34600111222',
      documentType: DocumentType.citizenId,
      documentNumber: '1.020.304.050',
    });
    expect(api.updates).toEqual([
      {
        fecha_nacimiento: '1998-04-17',
        tipo_documento: 'cc',
        numero_documento: '1020304050',
        telefono: '3104567890',
        celular_emergencia: '+34600111222',
      },
    ]);
    expect(profile.hasTravelerDetails).toBe(true);
    expect(profile.birthDate).toEqual(localDate(1998, 4, 17));
  });

  test('un número que no sirve para su tipo, un celular inválido o una fecha futura no llegan al servidor', async () => {
    const valid = {
      birthDate: localDate(1998, 4, 17),
      phone: '3104567890',
      emergencyPhone: '3109876543',
      documentType: DocumentType.citizenId,
      documentNumber: '1020304050',
    };
    for (const details of [
      { ...valid, documentNumber: 'AB123456' },
      { ...valid, phone: '604456789' },
      { ...valid, phone: '+34600111222' },
      { ...valid, emergencyPhone: '' },
      { ...valid, emergencyPhone: '604456789' },
      { ...valid, birthDate: localDate(2026, 11, 28) },
      { ...valid, birthDate: localDate(1899, 12, 31) },
    ]) {
      await expect(repo().updateTravelerDetails(details)).rejects.toBeInstanceOf(ArgumentError);
    }
    expect(api.calls).toEqual([]);
  });

  test('sin sesión: StateError', async () => {
    api.userId = null;
    await expect(
      repo().updateTravelerDetails({
        birthDate: localDate(1998, 4, 17),
        phone: '3104567890',
        emergencyPhone: '3109876543',
        documentType: DocumentType.passport,
        documentNumber: 'AB1234',
      }),
    ).rejects.toBeInstanceOf(StateError);
  });
});

describe('updateBasics', () => {
  test('escribe el nombre recortado y el celular (vacío = sin celular)', async () => {
    await repo().updateBasics({ name: '  Ana María  ', phone: '3104567890' });
    await repo().updateBasics({ name: 'Ana', phone: '' });
    expect(api.updates).toEqual([
      { nombre: 'Ana María', telefono: '3104567890' },
      { nombre: 'Ana', telefono: null },
    ]);
  });

  test('un nombre vacío no se guarda', async () => {
    await expect(repo().updateBasics({ name: '   ', phone: null })).rejects.toBeInstanceOf(ArgumentError);
    expect(api.calls).toEqual([]);
  });
});

describe('foto de perfil', () => {
  const bytes = new ArrayBuffer(8);

  test('una sola ruta por viajero: `<id>/avatar`, sin extensión', () => {
    expect(profileAvatarPath('viajero-1')).toBe(AVATAR);
  });

  test('sin foto: sube `<id>/avatar` pisando, guarda la ruta y no borra nada', async () => {
    const profile = await repo().uploadPhoto({ bytes, contentType: 'image/jpeg' });
    expect(api.calls).toEqual(['profile:viajero-1', `upload:${AVATAR}:pisa`, 'update:viajero-1']);
    expect(api.uploads).toEqual([{ path: AVATAR, bytes, contentType: 'image/jpeg', overwrite: true }]);
    expect(api.updates).toEqual([{ foto_path: AVATAR }]);
    expect(api.removed).toEqual([]);
    expect(profile.photoPath).toBe(AVATAR);
  });

  test('el nombre no depende del formato: png y webp van a la misma ruta', async () => {
    await repo().uploadPhoto({ bytes, contentType: 'image/png' });
    await repo().uploadPhoto({ bytes, contentType: 'image/webp' });
    expect(api.uploads.map((u) => [u.path, u.contentType])).toEqual([
      [AVATAR, 'image/png'],
      [AVATAR, 'image/webp'],
    ]);
  });

  test('con el avatar ya guardado: lo pisa y nada más (la fila no cambia y no se borra nada)', async () => {
    api.row = { ...api.row, foto_path: AVATAR };
    const profile = await repo().uploadPhoto({ bytes, contentType: 'image/png' });
    expect(api.calls).toEqual(['profile:viajero-1', `upload:${AVATAR}:pisa`]);
    expect(api.updates).toEqual([]);
    expect(api.removed).toEqual([]);
    expect(profile.photoPath).toBe(AVATAR);
  });

  test('con una foto de antes de 0020: sube el avatar, guarda la ruta y RECIÉN ENTONCES borra la vieja', async () => {
    api.row = { ...api.row, foto_path: LEGACY };
    const profile = await repo().uploadPhoto({ bytes, contentType: 'image/jpeg' });
    expect(api.calls).toEqual(['profile:viajero-1', `upload:${AVATAR}:pisa`, 'update:viajero-1', `remove:${LEGACY}`]);
    expect(api.updates).toEqual([{ foto_path: AVATAR }]);
    expect(profile.photoPath).toBe(AVATAR);
  });

  test('si guardar la ruta falla: la foto vieja se queda y el avatar recién subido NO se borra', async () => {
    api.row = { ...api.row, foto_path: LEGACY };
    api.updateFailure = new Error('sin red');
    await expect(repo().uploadPhoto({ bytes, contentType: 'image/jpeg' })).rejects.toThrow('sin red');
    // Nunca se borra el avatar: el siguiente intento lo pisa (es el único objeto que se puede subir).
    expect(api.removed).toEqual([]);
    expect(api.row['foto_path']).toBe(LEGACY);
  });

  test('si la subida falla, no se toca la fila ni se borra nada', async () => {
    api.row = { ...api.row, foto_path: LEGACY };
    api.uploadPhoto = async () => {
      throw new Error('demasiado grande');
    };
    await expect(repo().uploadPhoto({ bytes, contentType: 'image/jpeg' })).rejects.toThrow('demasiado grande');
    expect(api.calls).toEqual(['profile:viajero-1']);
  });

  test('si borrar la vieja falla, el avatar ya quedó guardado (no se lanza)', async () => {
    api.row = { ...api.row, foto_path: LEGACY };
    api.removePhotos = async () => {
      throw new Error('storage caído');
    };
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const profile = await repo().uploadPhoto({ bytes, contentType: 'image/jpeg' });
      expect(profile.photoPath).toBe(AVATAR);
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  test('un formato que el bucket no acepta no llega al servidor (ArgumentError)', async () => {
    expect(PROFILE_PHOTO_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp']);
    for (const contentType of ['image/heic', 'image/gif', 'image/svg+xml', 'text/html']) {
      await expect(repo().uploadPhoto({ bytes, contentType: contentType as ProfilePhotoType })).rejects.toBeInstanceOf(ArgumentError);
    }
    expect(api.calls).toEqual([]);
  });

  test('quitar la foto: primero la ruta en null y después el archivo (el avatar)', async () => {
    api.row = { ...api.row, foto_path: AVATAR };
    const profile = await repo().removePhoto();
    expect(api.calls).toEqual(['profile:viajero-1', 'update:viajero-1', `remove:${AVATAR}`]);
    expect(api.updates).toEqual([{ foto_path: null }]);
    expect(profile.photoPath).toBeNull();
  });

  test('quitar una foto de antes de 0020: la ruta en null y después el archivo viejo', async () => {
    api.row = { ...api.row, foto_path: LEGACY };
    await repo().removePhoto();
    expect(api.calls).toEqual(['profile:viajero-1', 'update:viajero-1', `remove:${LEGACY}`]);
  });

  test('quitar sin foto no escribe nada', async () => {
    await repo().removePhoto();
    expect(api.calls).toEqual(['profile:viajero-1']);
  });

  test('photo: firma la ruta por una hora y la clave de caché es la ruta + la versión del objeto', async () => {
    expect(PROFILE_PHOTO_URL_SECONDS).toBe(3600);
    api.versions[AVATAR] = 'b3427858';
    expect(await repo().photo(AVATAR)).toEqual({ url: `https://firmada.test/${AVATAR}?t=3600`, cacheKey: `${AVATAR}#b3427858` });
    expect(api.calls).toEqual([`sign:${AVATAR}:3600`, `version:${AVATAR}`]);
  });

  test('photo: pisar el avatar (misma ruta) da otra clave de caché, así no se ve la foto vieja', async () => {
    api.row = { ...api.row, foto_path: AVATAR };
    api.versions[AVATAR] = 'antes';
    const before = await repo().photo(AVATAR);
    const saved = await repo().uploadPhoto({ bytes, contentType: 'image/jpeg' });
    const after = await repo().photo(saved.photoPath);
    expect(saved.photoPath).toBe(AVATAR);
    expect(before!.cacheKey).toBe(`${AVATAR}#antes`);
    expect(after!.cacheKey).toBe(`${AVATAR}#subida-1`);
  });

  test('photo: sin versión (o si no se puede leer), la clave es la URL firmada: nunca una clave vieja', async () => {
    expect(await repo().photo(LEGACY)).toEqual({ url: `https://firmada.test/${LEGACY}?t=3600`, cacheKey: `https://firmada.test/${LEGACY}?t=3600` });
    api.versionFailure = new Error('sin red');
    expect((await repo().photo(AVATAR))!.cacheKey).toBe(`https://firmada.test/${AVATAR}?t=3600`);
  });

  test('photo: si no se puede firmar, lanza (el VM muestra la inicial); sin foto, null sin consultar', async () => {
    api.signedPhotoUrl = async () => {
      throw new Error('sin red');
    };
    await expect(repo().photo(AVATAR)).rejects.toThrow('sin red');
    api.calls.length = 0;
    expect(await repo().photo(null)).toBeNull();
    expect(api.calls).toEqual([]);
  });
});
