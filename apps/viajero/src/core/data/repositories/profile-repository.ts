import { ArgumentError, StateError } from '../../errors/programming-errors';
import { Profile } from '../../models/profile';
import {
  documentNumberProblem,
  isValidBirthDate,
  isValidPhone,
  normalizeDocumentNumber,
  type TravelerDetails,
} from '../../models/traveler-details';
import { dateToIso } from '../../utils/dates';
import type { ProfileApi } from '../services/profile-api';

/** La URL firmada de la foto dura una hora (D-f); la caché de `expo-image` usa la ruta, no la URL. */
export const PROFILE_PHOTO_URL_SECONDS = 3600;

/** Formatos que acepta el bucket `profile-photos`. */
export type ProfilePhotoType = 'image/jpeg' | 'image/png' | 'image/webp';

const PHOTO_EXTENSION: Record<ProfilePhotoType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Perfil del viajero con sesión: sus datos («Completa tus datos», «Editar perfil») y su foto. Aquí
 * vive la traducción modelo ↔ columnas de `profiles` (D-f); la `ProfileApi` solo mueve filas. NO
 * traduce errores (salen crudos, como en los demás repositorios), y nunca los registra: un error
 * de la BD puede traer en su detalle la fila con el documento.
 */
export class ProfileRepository {
  private readonly api: ProfileApi;
  private readonly clock: () => Date;

  constructor({ api, clock = () => new Date() }: { api: ProfileApi; clock?: () => Date }) {
    this.api = api;
    this.clock = clock;
  }

  private async userId(): Promise<string> {
    const uid = await this.api.currentUserId();
    if (uid === null) throw new StateError('No hay sesión activa');
    return uid;
  }

  /** El perfil del usuario con sesión; sin sesión → `StateError`. */
  async current(): Promise<Profile> {
    return Profile.fromMap(await this.api.profile(await this.userId()));
  }

  /**
   * Guarda los datos del paso 2 en la fila del perfil (no en los metadatos de auth: viajarían en
   * cada JWT, D-f). Lo que no cumple las reglas de `traveler-details` no llega al servidor
   * (`ArgumentError`: la vista valida antes).
   */
  async updateTravelerDetails(details: TravelerDetails): Promise<Profile> {
    if (!isValidBirthDate(details.birthDate, this.clock())) throw new ArgumentError('Fecha de nacimiento inválida.');
    if (!isValidPhone(details.phone)) throw new ArgumentError('Celular inválido.');
    if (documentNumberProblem(details.documentType, details.documentNumber) !== null) {
      throw new ArgumentError('Número de documento inválido para su tipo.');
    }
    const uid = await this.userId();
    const row = await this.api.updateProfile(uid, {
      fecha_nacimiento: dateToIso(details.birthDate),
      tipo_documento: details.documentType,
      numero_documento: normalizeDocumentNumber(details.documentNumber),
      telefono: details.phone,
    });
    return Profile.fromMap(row);
  }

  /** Nombre y celular («Editar perfil»). Un celular vacío se guarda como null. */
  async updateBasics({ name, phone }: { name: string; phone: string | null }): Promise<Profile> {
    const trimmed = name.trim();
    if (trimmed === '') throw new ArgumentError('El nombre no puede quedar vacío.');
    const uid = await this.userId();
    const row = await this.api.updateProfile(uid, { nombre: trimmed, telefono: phone === null || phone.trim() === '' ? null : phone });
    return Profile.fromMap(row);
  }

  /**
   * Sube una foto nueva a `<id>/<timestamp>.<ext>` (un nombre nuevo cada vez, así la caché por ruta
   * nunca muestra la vieja), guarda la ruta y RECIÉN ENTONCES borra la anterior. Si guardar falla,
   * la anterior se queda y la recién subida se borra.
   */
  async uploadPhoto({ bytes, contentType }: { bytes: ArrayBuffer; contentType: ProfilePhotoType }): Promise<Profile> {
    const uid = await this.userId();
    const previous = Profile.fromMap(await this.api.profile(uid)).photoPath;
    const path = `${uid}/${this.clock().getTime()}.${PHOTO_EXTENSION[contentType]}`;
    await this.api.uploadPhoto(path, bytes, contentType);
    let saved: Profile;
    try {
      saved = Profile.fromMap(await this.api.updateProfile(uid, { foto_path: path }));
    } catch (e) {
      await this.removeQuietly([path]);
      throw e;
    }
    if (previous !== null && previous !== path) await this.removeQuietly([previous]);
    return saved;
  }

  /** Quita la foto: primero la ruta en null y después el archivo. Sin foto no hace nada. */
  async removePhoto(): Promise<Profile> {
    const uid = await this.userId();
    const profile = Profile.fromMap(await this.api.profile(uid));
    if (profile.photoPath === null) return profile;
    const saved = Profile.fromMap(await this.api.updateProfile(uid, { foto_path: null }));
    await this.removeQuietly([profile.photoPath]);
    return saved;
  }

  /** URL firmada de la foto por [PROFILE_PHOTO_URL_SECONDS]; null sin foto. */
  async photoUrl(photoPath: string | null): Promise<string | null> {
    if (photoPath === null) return null;
    return this.api.signedPhotoUrl(photoPath, PROFILE_PHOTO_URL_SECONDS);
  }

  /** Un archivo que no se pudo borrar queda huérfano en el bucket, pero el perfil ya está bien. */
  private async removeQuietly(paths: string[]): Promise<void> {
    try {
      await this.api.removePhotos(paths);
    } catch {
      console.warn('ProfileRepository: no se pudo borrar una foto del bucket.');
    }
  }
}
