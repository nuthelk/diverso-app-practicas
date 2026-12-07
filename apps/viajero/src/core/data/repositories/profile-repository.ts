import { ArgumentError, StateError } from '../../errors/programming-errors';
import { Profile } from '../../models/profile';
import {
  documentNumberProblem,
  isValidBirthDate,
  isValidContactPhone,
  isValidPhone,
  normalizeDocumentNumber,
  type TravelerDetails,
} from '../../models/traveler-details';
import { dateToIso } from '../../utils/dates';
import type { ProfileApi } from '../services/profile-api';

/**
 * La URL firmada de la foto dura una hora (D-f); la caché de `expo-image` no usa la URL sino
 * [ProfilePhoto.cacheKey].
 */
export const PROFILE_PHOTO_URL_SECONDS = 3600;

/** Formatos que acepta el bucket `profile-photos` (`allowed_mime_types` de 0019). */
export const PROFILE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ProfilePhotoType = (typeof PROFILE_PHOTO_TYPES)[number];

const isProfilePhotoType = (contentType: string): contentType is ProfilePhotoType =>
  (PROFILE_PHOTO_TYPES as readonly string[]).includes(contentType);

/**
 * La única foto de cada viajero (0020): `<id>/avatar`, sin extensión (el nombre no depende del
 * formato) y que se pisa en cada cambio. Es la única ruta que el bucket deja subir.
 */
export const profileAvatarPath = (userId: string): string => `${userId}/avatar`;

/** La foto lista para mostrar con `expo-image`. */
export interface ProfilePhoto {
  /** URL firmada por [PROFILE_PHOTO_URL_SECONDS]. */
  url: string;
  /**
   * Clave de la caché: la ruta + la versión del objeto. No cambia cuando se vuelve a firmar (la URL
   * cambia cada vez), así la foto no se vuelve a bajar en cada carga, pero SÍ cuando se pisa el avatar
   * (la ruta es la misma y la versión no). Sin versión, la URL firmada.
   */
  cacheKey: string;
}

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
    if (!isValidContactPhone(details.emergencyPhone)) throw new ArgumentError('Celular de emergencia inválido.');
    if (documentNumberProblem(details.documentType, details.documentNumber) !== null) {
      throw new ArgumentError('Número de documento inválido para su tipo.');
    }
    const uid = await this.userId();
    const row = await this.api.updateProfile(uid, {
      fecha_nacimiento: dateToIso(details.birthDate),
      tipo_documento: details.documentType,
      numero_documento: normalizeDocumentNumber(details.documentNumber),
      telefono: details.phone,
      celular_emergencia: details.emergencyPhone,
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
   * Pisa la foto del viajero en [profileAvatarPath] (0020). Si `foto_path` ya es el avatar, no hay
   * nada más que hacer; si no (sin foto, o una de antes de 0020 `<id>/<archivo>.<ext>`), guarda la
   * ruta y RECIÉN ENTONCES borra la vieja (sin garantía: si falla, queda ese objeto, pero ya no se
   * crean más). El avatar recién subido nunca se borra: si guardar la ruta falla, queda sin usar y el
   * próximo intento lo pisa (la foto que se ve sigue siendo la anterior). Un formato que el bucket no
   * acepta no llega al servidor (`ArgumentError`: el selector ya lo filtra).
   */
  async uploadPhoto({ bytes, contentType }: { bytes: ArrayBuffer; contentType: ProfilePhotoType }): Promise<Profile> {
    if (!isProfilePhotoType(contentType)) throw new ArgumentError('Formato de foto no admitido.');
    const uid = await this.userId();
    const current = Profile.fromMap(await this.api.profile(uid));
    const path = profileAvatarPath(uid);
    await this.api.uploadPhoto(path, bytes, contentType, { overwrite: true });
    if (current.photoPath === path) return current;
    const saved = Profile.fromMap(await this.api.updateProfile(uid, { foto_path: path }));
    if (current.photoPath !== null) await this.removeQuietly([current.photoPath]);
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

  /**
   * La foto de [photoPath] para mostrar: una URL firmada NUEVA cada vez (también justo después de
   * pisar el avatar) y su clave de caché ([ProfilePhoto.cacheKey]); null sin foto. Si no se puede
   * firmar, lanza; si no se puede leer la versión, la clave es la URL (nunca una clave vieja).
   */
  async photo(photoPath: string | null): Promise<ProfilePhoto | null> {
    if (photoPath === null) return null;
    const [url, version] = await Promise.all([
      this.api.signedPhotoUrl(photoPath, PROFILE_PHOTO_URL_SECONDS),
      this.api.photoVersion(photoPath).catch(() => null),
    ]);
    return { url, cacheKey: version === null ? url : `${photoPath}#${version}` };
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
