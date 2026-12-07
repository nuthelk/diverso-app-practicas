import {
  DocumentType,
  localDate,
  normalizeDocumentNumber,
  Profile,
  profileAvatarPath,
  UserRole,
  type ProfileData,
  type ProfilePhoto,
  type ProfilePhotoType,
  type ProfileRepository,
  type Public,
  type TravelerDetails,
} from '@/core';

import type { Gate } from './gate';

/** Los datos del paso 2 de la viajera de prueba. */
export const TEST_TRAVELER_DETAILS: TravelerDetails = {
  birthDate: localDate(1998, 4, 17),
  phone: '3104567890',
  emergencyPhone: '3109876543',
  documentType: DocumentType.citizenId,
  documentNumber: '1020304050',
};

/**
 * Perfil de la viajera de prueba. Por defecto CON los datos del viajero (puede pagar);
 * `{ withDetails: false }` es la cuenta que saltó «Completa tus datos».
 */
export function testProfile({ withDetails = true, ...overrides }: { withDetails?: boolean } & Partial<ProfileData> = {}): Profile {
  return new Profile({
    id: 'viajero-1',
    role: UserRole.traveler,
    name: 'Ana',
    phone: withDetails ? TEST_TRAVELER_DETAILS.phone : null,
    createdAt: localDate(2026, 11, 2),
    ...(withDetails
      ? {
          emergencyPhone: TEST_TRAVELER_DETAILS.emergencyPhone,
          birthDate: TEST_TRAVELER_DETAILS.birthDate,
          documentType: TEST_TRAVELER_DETAILS.documentType,
          documentNumber: TEST_TRAVELER_DETAILS.documentNumber,
        }
      : {}),
    ...overrides,
  });
}

/** La URL «firmada» que da el doble para [photoPath]. */
export const signedPhotoUrl = (photoPath: string) => `https://firmada.test/${photoPath}`;

/** La clave de caché que da el doble para [photoPath] en su [version] (la 1 es la de antes de subir nada). */
export const photoCacheKey = (photoPath: string, version = 1) => `${photoPath}#v${version}`;

/** Copia de [p] con [changes] (el `Profile` no tiene `copyWith`). */
function withChanges(p: Profile, changes: Partial<ProfileData>): Profile {
  return new Profile({
    id: p.id,
    role: p.role,
    name: p.name,
    phone: p.phone,
    emergencyPhone: p.emergencyPhone,
    createdAt: p.createdAt,
    birthDate: p.birthDate,
    documentType: p.documentType,
    documentNumber: p.documentNumber,
    photoPath: p.photoPath,
    ...changes,
  });
}

/**
 * `ProfileRepository` sin Supabase (T17): guarda en memoria, registra cada llamada y puede fallar
 * o quedar en espera. La `ProfileApi` real (`ProfileApiSupabase`, T19) se prueba aparte, con
 * `fake-supabase`.
 */
export class FakeProfileRepository implements Public<ProfileRepository> {
  profile: Profile;

  /** Si no es null, `current` lo lanza (perfil ilegible: sin red, base sin migrar…). */
  failure: unknown = null;
  /** Si no es null, las escrituras lo lanzan. */
  saveFailure: unknown = null;
  /** Si no es null, subir y quitar la foto lo lanzan (los datos sí se guardan). */
  photoFailure: unknown = null;
  /** Si no es null, `photo` lo lanza (no se pudo firmar la URL). */
  photoUrlFailure: unknown = null;
  /**
   * Versión del objeto de la foto (como la de Storage): cada subida la sube, aunque la ruta sea la
   * misma (`<id>/avatar`), y con ella cambia la clave de caché ([photoCacheKey]).
   */
  photoVersion = 1;
  /** Si no es null, `current` y las escrituras esperan a que se complete. */
  gate: Gate | null = null;

  /** Cuántas veces se leyó el perfil. */
  reads = 0;
  readonly savedDetails: TravelerDetails[] = [];
  readonly savedBasics: { name: string; phone: string | null }[] = [];
  readonly uploads: ProfilePhotoType[] = [];
  /** Los bytes de cada subida, en orden. */
  readonly uploadedBytes: ArrayBuffer[] = [];
  photoRemovals = 0;
  /** Cada ruta de la que se pidió la URL firmada. */
  readonly signedPaths: string[] = [];

  constructor({ profile = testProfile() }: { profile?: Profile } = {}) {
    this.profile = profile;
  }

  async current(): Promise<Profile> {
    this.reads++;
    await this.gate?.promise;
    if (this.failure !== null) throw this.failure;
    return this.profile;
  }

  async updateTravelerDetails(details: TravelerDetails): Promise<Profile> {
    await this.gate?.promise;
    if (this.saveFailure !== null) throw this.saveFailure;
    this.savedDetails.push({ ...details });
    this.profile = withChanges(this.profile, {
      birthDate: details.birthDate,
      phone: details.phone,
      emergencyPhone: details.emergencyPhone,
      documentType: details.documentType,
      documentNumber: normalizeDocumentNumber(details.documentNumber),
    });
    return this.profile;
  }

  async updateBasics({ name, phone }: { name: string; phone: string | null }): Promise<Profile> {
    await this.gate?.promise;
    if (this.saveFailure !== null) throw this.saveFailure;
    this.savedBasics.push({ name, phone });
    this.profile = withChanges(this.profile, { name: name.trim(), phone });
    return this.profile;
  }

  async uploadPhoto({ bytes, contentType }: { bytes: ArrayBuffer; contentType: ProfilePhotoType }): Promise<Profile> {
    await this.gate?.promise;
    if (this.saveFailure !== null) throw this.saveFailure;
    if (this.photoFailure !== null) throw this.photoFailure;
    this.uploads.push(contentType);
    this.uploadedBytes.push(bytes);
    this.photoVersion++;
    this.profile = withChanges(this.profile, { photoPath: profileAvatarPath(this.profile.id) });
    return this.profile;
  }

  async removePhoto(): Promise<Profile> {
    await this.gate?.promise;
    if (this.saveFailure !== null) throw this.saveFailure;
    if (this.photoFailure !== null) throw this.photoFailure;
    this.photoRemovals++;
    this.profile = withChanges(this.profile, { photoPath: null });
    return this.profile;
  }

  async photo(photoPath: string | null): Promise<ProfilePhoto | null> {
    if (photoPath === null) return null;
    this.signedPaths.push(photoPath);
    if (this.photoUrlFailure !== null) throw this.photoUrlFailure;
    return { url: signedPhotoUrl(photoPath), cacheKey: photoCacheKey(photoPath, this.photoVersion) };
  }
}
