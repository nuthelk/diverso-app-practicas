import { ProfileRepository, PROFILE_PHOTO_URL_SECONDS } from '@/core/data/repositories/profile-repository';
import type { ProfileApi } from '@/core/data/services/profile-api';
import { ArgumentError, StateError } from '@/core/errors/programming-errors';
import { DocumentType } from '@/core/models/enums';
import type { Row } from '@/core/models/row';
import { localDate, utcDate } from '@/core/utils/dates';

/**
 * `ProfileRepository` sobre una `ProfileApi` en memoria: el mapeo modelo ↔ columnas de `profiles`,
 * la ruta de la foto en `profile-photos` y el orden de subir / guardar / borrar. La `ProfileApi`
 * real (`ProfileApiSupabase`, T19) se prueba con `fake-supabase` en
 * `tests/core/data/services/profile-api.test.ts`, también con este repositorio encima.
 */

class MemoryProfileApi implements ProfileApi {
  userId: string | null = 'viajero-1';
  row: Row = { id: 'viajero-1', rol: 'viajero', nombre: 'Ana', telefono: null, foto_path: null };
  readonly calls: string[] = [];
  readonly updates: Row[] = [];
  readonly uploads: { path: string; bytes: ArrayBuffer; contentType: string }[] = [];
  readonly removed: string[][] = [];
  updateFailure: unknown = null;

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

  async uploadPhoto(path: string, bytes: ArrayBuffer, contentType: string) {
    this.calls.push(`upload:${path}`);
    this.uploads.push({ path, bytes, contentType });
  }

  async removePhotos(paths: string[]) {
    this.calls.push(`remove:${paths.join(',')}`);
    this.removed.push(paths);
  }

  async signedPhotoUrl(path: string, expiresInSeconds: number) {
    this.calls.push(`sign:${path}:${expiresInSeconds}`);
    return `https://firmada.test/${path}?t=${expiresInSeconds}`;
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
      documentType: DocumentType.citizenId,
      documentNumber: '1.020.304.050',
    });
    expect(api.updates).toEqual([
      { fecha_nacimiento: '1998-04-17', tipo_documento: 'cc', numero_documento: '1020304050', telefono: '3104567890' },
    ]);
    expect(profile.hasTravelerDetails).toBe(true);
    expect(profile.birthDate).toEqual(localDate(1998, 4, 17));
  });

  test('un número que no sirve para su tipo, un celular inválido o una fecha futura no llegan al servidor', async () => {
    const valid = { birthDate: localDate(1998, 4, 17), phone: '3104567890', documentType: DocumentType.citizenId, documentNumber: '1020304050' };
    for (const details of [
      { ...valid, documentNumber: 'AB123456' },
      { ...valid, phone: '604456789' },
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
      repo().updateTravelerDetails({ birthDate: localDate(1998, 4, 17), phone: '3104567890', documentType: DocumentType.passport, documentNumber: 'AB1234' }),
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

  test('sube a `<id>/<timestamp>.jpg`, guarda la ruta y recién entonces borra la anterior', async () => {
    api.row = { ...api.row, foto_path: 'viajero-1/100.jpg' };
    const profile = await repo().uploadPhoto({ bytes, contentType: 'image/jpeg' });
    const path = `viajero-1/${now.getTime()}.jpg`;
    expect(api.calls).toEqual(['profile:viajero-1', `upload:${path}`, 'update:viajero-1', 'remove:viajero-1/100.jpg']);
    expect(api.uploads).toEqual([{ path, bytes, contentType: 'image/jpeg' }]);
    expect(api.updates).toEqual([{ foto_path: path }]);
    expect(profile.photoPath).toBe(path);
  });

  test('la extensión sale del tipo (png, webp) y sin foto anterior no borra nada', async () => {
    await repo().uploadPhoto({ bytes, contentType: 'image/png' });
    expect(api.uploads[0]!.path).toBe(`viajero-1/${now.getTime()}.png`);
    await repo().uploadPhoto({ bytes, contentType: 'image/webp' });
    expect(api.uploads[1]!.path).toBe(`viajero-1/${now.getTime()}.webp`);
    expect(api.removed).toEqual([[`viajero-1/${now.getTime()}.png`]]);
  });

  test('si guardar la ruta falla, la foto anterior se queda y la recién subida se borra', async () => {
    api.row = { ...api.row, foto_path: 'viajero-1/100.jpg' };
    api.updateFailure = new Error('sin red');
    await expect(repo().uploadPhoto({ bytes, contentType: 'image/jpeg' })).rejects.toThrow('sin red');
    expect(api.removed).toEqual([[`viajero-1/${now.getTime()}.jpg`]]);
    expect(api.row['foto_path']).toBe('viajero-1/100.jpg');
  });

  test('si borrar la anterior falla, la foto nueva ya quedó guardada (no se lanza)', async () => {
    api.row = { ...api.row, foto_path: 'viajero-1/100.jpg' };
    api.removePhotos = async () => {
      throw new Error('storage caído');
    };
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const profile = await repo().uploadPhoto({ bytes, contentType: 'image/jpeg' });
      expect(profile.photoPath).toBe(`viajero-1/${now.getTime()}.jpg`);
    } finally {
      warn.mockRestore();
    }
  });

  test('quitar la foto: primero la ruta en null y después el archivo', async () => {
    api.row = { ...api.row, foto_path: 'viajero-1/100.jpg' };
    const profile = await repo().removePhoto();
    expect(api.calls).toEqual(['profile:viajero-1', 'update:viajero-1', 'remove:viajero-1/100.jpg']);
    expect(api.updates).toEqual([{ foto_path: null }]);
    expect(profile.photoPath).toBeNull();
  });

  test('quitar sin foto no escribe nada', async () => {
    await repo().removePhoto();
    expect(api.calls).toEqual(['profile:viajero-1']);
  });

  test('photoUrl firma la ruta por una hora; sin foto, null sin consultar', async () => {
    expect(PROFILE_PHOTO_URL_SECONDS).toBe(3600);
    expect(await repo().photoUrl('viajero-1/100.jpg')).toBe('https://firmada.test/viajero-1/100.jpg?t=3600');
    expect(await repo().photoUrl(null)).toBeNull();
    expect(api.calls).toEqual(['sign:viajero-1/100.jpg:3600']);
  });
});
