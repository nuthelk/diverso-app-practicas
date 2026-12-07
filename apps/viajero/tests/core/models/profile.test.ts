import { DocumentType, UserRole } from '@/core/models/enums';
import { Profile } from '@/core/models/profile';
import { localDate, utcDate } from '@/core/utils/dates';

/**
 * `Profile.fromMap` con la fila de `profiles` de hoy (`id, rol, nombre, telefono, created_at`) y
 * con las columnas de la migración 0019 (`fecha_nacimiento`, `tipo_documento`, `numero_documento`,
 * `foto_path`, D-f). Las nuevas son opcionales: hasta que exista 0019 la fila no las trae.
 */

const currentRow = {
  id: 'viajero-1',
  rol: 'viajero',
  nombre: 'Valentina Restrepo',
  telefono: '3104567890',
  created_at: '2026-11-02T14:30:00.123456+00:00',
};

const completeRow = {
  ...currentRow,
  fecha_nacimiento: '1998-04-17',
  tipo_documento: 'cc',
  numero_documento: '1020304050',
  celular_emergencia: '3109876543',
  foto_path: 'viajero-1/1764250000000.jpg',
};

describe('Profile.fromMap', () => {
  test('sin las columnas nuevas (la fila de hoy): lee lo de siempre, `createdAt`, y los datos del viajero en null', () => {
    const p = Profile.fromMap(currentRow);
    expect(p).toMatchObject({
      id: 'viajero-1',
      role: UserRole.traveler,
      name: 'Valentina Restrepo',
      phone: '3104567890',
      birthDate: null,
      documentType: null,
      documentNumber: null,
      photoPath: null,
    });
    expect(p.createdAt).toEqual(utcDate(2026, 11, 2, 14, 30, 0, 123));
    expect(p.hasTravelerDetails).toBe(false);
  });

  test('con las columnas nuevas: fecha de nacimiento como medianoche local, tipo y número, y la foto', () => {
    const p = Profile.fromMap(completeRow);
    expect(p.birthDate).toEqual(localDate(1998, 4, 17));
    expect(p.documentType).toBe(DocumentType.citizenId);
    expect(p.documentNumber).toBe('1020304050');
    expect(p.photoPath).toBe('viajero-1/1764250000000.jpg');
    expect(p.hasTravelerDetails).toBe(true);
  });

  test('con las columnas nuevas en null (cuenta que saltó el paso 2): sin datos del viajero', () => {
    const p = Profile.fromMap({ ...currentRow, fecha_nacimiento: null, tipo_documento: null, numero_documento: null, foto_path: null });
    expect(p.hasTravelerDetails).toBe(false);
    expect(p.photoPath).toBeNull();
  });

  test('un tipo de documento que la app no conoce o una fecha ilegible se leen como null', () => {
    const p = Profile.fromMap({ ...completeRow, tipo_documento: 'dni', fecha_nacimiento: 'ayer' });
    expect(p.documentType).toBeNull();
    expect(p.birthDate).toBeNull();
    expect(p.hasTravelerDetails).toBe(false);
  });

  test('sin `created_at` (dobles de prueba) queda en null', () => {
    expect(Profile.fromMap({ id: 'u' }).createdAt).toBeNull();
  });
});

describe('hasTravelerDetails: los cinco datos del paso 2 (con el contacto de emergencia)', () => {
  const complete = Profile.fromMap(completeRow);
  const without = (changes: Partial<typeof completeRow> | Record<string, null>) =>
    Profile.fromMap({ ...completeRow, ...changes }).hasTravelerDetails;

  test('falta uno cualquiera → false (también un celular o un número vacío)', () => {
    expect(complete.hasTravelerDetails).toBe(true);
    expect(without({ fecha_nacimiento: null })).toBe(false);
    expect(without({ tipo_documento: null })).toBe(false);
    expect(without({ numero_documento: null })).toBe(false);
    expect(without({ numero_documento: '' })).toBe(false);
    expect(without({ telefono: null })).toBe(false);
    expect(without({ telefono: '  ' })).toBe(false);
  });

  test('el celular de contacto de emergencia también es obligatorio (S3): sin él o vacío → false', () => {
    expect(without({ celular_emergencia: null })).toBe(false);
    expect(without({ celular_emergencia: '  ' })).toBe(false);
    const { celular_emergencia: _omitted, ...withoutColumn } = completeRow;
    expect(Profile.fromMap(withoutColumn).hasTravelerDetails).toBe(false);
  });

  test('`emergencyPhone` lee `celular_emergencia`; sin la columna (base sin 0030) es null', () => {
    expect(Profile.fromMap(completeRow).emergencyPhone).toBe('3109876543');
    expect(Profile.fromMap(currentRow).emergencyPhone).toBeNull();
  });

  test('la foto no cuenta (es opcional)', () => {
    expect(without({ foto_path: null })).toBe(true);
  });
});
