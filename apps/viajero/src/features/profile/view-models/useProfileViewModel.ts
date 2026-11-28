import { useCallback, useRef, useState } from 'react';

import {
  isValidPhone,
  maskPhone,
  normalizePhone,
  type AuthRepository,
  type Profile,
  type ProfilePhoto,
  type ProfileRepository,
  type Public,
} from '@/core';
import { loggableError } from '@/features/shared/error-message';

import { devicePhotoPicker, type PhotoPicker, type PhotoSource, type PickedPhoto } from '../photo-picker';
import { phoneText, travelerSinceText } from '../profile-format';

/** Lo que se muestra mientras no hay nombre (cargando, error o perfil sin nombre). */
export const DEFAULT_NAME = 'Viajero';

export const LOAD_ERROR = 'No pudimos cargar tu perfil.';
export const SAVE_ERROR = 'No pudimos guardar los cambios. Revisa tu conexión e intenta de nuevo.';
export const PHOTO_UPLOAD_ERROR = 'No pudimos subir la foto. Tu foto anterior sigue igual.';
export const PHOTO_REMOVE_ERROR = 'No pudimos quitar la foto. Revisa tu conexión e intenta de nuevo.';
export const CAMERA_DENIED_MESSAGE = 'Para tomar la foto, permite el acceso a la cámara en los ajustes del teléfono.';
const LIBRARY_DENIED_MESSAGE = 'Para elegir la foto, permite el acceso a tus fotos en los ajustes del teléfono.';
const UNSUPPORTED_MESSAGE = 'Esa foto no tiene un formato compatible. Elige una JPG, PNG o WebP.';
const OPEN_FAILED: Record<PhotoSource, string> = {
  camera: 'No pudimos abrir la cámara. Intenta de nuevo.',
  library: 'No pudimos abrir tu galería. Intenta de nuevo.',
};
/** El mismo aviso del celular de «Completa tus datos». */
const PHONE_ERROR = 'Escribe un celular de 10 dígitos que empiece por 3.';

/**
 * Primera letra de [name] en mayúscula, sin partir el carácter (gotcha 16): el grafema entero
 * (un emoji con tono de piel, una letra con tilde combinada); `V` si el nombre está vacío.
 */
export function initialOf(name: string): string {
  if (name.length === 0) return 'V';
  const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  const first = Segmenter
    ? new Segmenter(undefined, { granularity: 'grapheme' }).segment(name)[Symbol.iterator]().next().value?.segment
    : Array.from(name)[0]; // Sin Intl.Segmenter: el primer punto de código (el rune de Dart).
  return (first ?? name).toUpperCase();
}

/**
 * - `saved`: se guardó algo; la hoja se cerró (la vista avisa «Perfil actualizado.»).
 * - `unchanged`: no había nada que guardar; la hoja se cerró.
 * - `failed`: un dato inválido o un error; la hoja sigue abierta con el aviso.
 * - `null`: ya estaba guardando (doble toque) o la hoja no estaba abierta.
 */
export type SaveResult = 'saved' | 'unchanged' | 'failed' | null;

/** La foto del borrador: la de siempre, una elegida (sin subir) o quitada. */
type DraftPhoto = { kind: 'unchanged' } | { kind: 'picked'; photo: PickedPhoto } | { kind: 'removed' };

const UNCHANGED: DraftPhoto = { kind: 'unchanged' };

interface EditState {
  open: boolean;
  name: string;
  /** Con la máscara del campo («310 456 7890»). */
  phone: string;
  /** El celular con el que se abrió (o el último guardado): si no cambió, no se valida ni se envía. */
  initialPhone: string;
  photo: DraftPhoto;
  /** Ya se intentó guardar: el aviso del celular se muestra (y se recalcula al escribir). */
  attempted: boolean;
  saving: boolean;
  /** Aviso de la hoja (guardar falló, permiso negado…). */
  message: string | null;
  /** Sube con cada foto elegida: el avatar de la hoja hace pop. */
  pop: number;
}

interface ProfileState {
  /** Lo que se muestra: nombre, teléfono y alta. */
  profile: Profile | null;
  /**
   * El perfil de VIAJERO (`profiles.current()`): datos del paso 2 y foto. null = no se pudo leer
   * (sin red, o una base sin la migración 0019): no sabemos si faltan datos ni si hay foto.
   */
  traveler: Profile | null;
  photoUrl: string | null;
  /** Clave de caché de [photoUrl] (`ProfilePhoto.cacheKey`, o la URI local de la foto recién subida). */
  photoKey: string | null;
  loading: boolean;
  /** Mensaje para el usuario si el perfil no se pudo cargar. */
  error: string | null;
  email: string;
  /** Sube con cada guardado: el avatar grande hace pop. */
  avatarPop: number;
  edit: EditState;
}

const closedEdit: EditState = {
  open: false,
  name: '',
  phone: '',
  initialPhone: '',
  photo: UNCHANGED,
  attempted: false,
  saving: false,
  message: null,
  pop: 0,
};

const initialState: ProfileState = {
  profile: null,
  traveler: null,
  photoUrl: null,
  photoKey: null,
  loading: true,
  error: null,
  email: '',
  avatarPop: 0,
  edit: closedEdit,
};

/** Lo que guarda el estado de [photo]: su URL y su clave de caché (sin foto, las dos en null). */
const shownPhoto = (photo: ProfilePhoto | null): Pick<ProfileState, 'photoUrl' | 'photoKey'> => ({
  photoUrl: photo?.url ?? null,
  photoKey: photo?.cacheKey ?? null,
});

/** El celular del borrador cambió respecto del que tenía al abrir (se comparan los dígitos). */
const phoneChanged = (edit: EditState) => normalizePhone(edit.phone) !== normalizePhone(edit.initialPhone);

/** Aviso del celular: solo si cambió y no es un celular válido (vacío se guarda como «sin teléfono»). */
function phoneProblem(edit: EditState): string | null {
  if (!phoneChanged(edit)) return null;
  const digits = normalizePhone(edit.phone);
  return digits === '' || isValidPhone(digits) ? null : PHONE_ERROR;
}

/**
 * ViewModel del perfil (`FinalPerfil`, T18): carga lo que se muestra, edita nombre, celular y foto
 * en un borrador («Editar perfil») y cierra la sesión.
 *
 * Dos fuentes (decisión de T19, L22): lo básico sale de `auth.currentProfile()` (la fila de
 * `profiles` con `*`, funciona con y sin la migración 0019) y el perfil de viajero de
 * `profiles.current()` (`ProfileApiSupabase`, que nombra las columnas de 0019): contra una base sin
 * 0019 ese no se puede leer y la pantalla se ve igual, con la inicial y sin el aviso «Completa tus
 * datos» (no se sabe si faltan). Se pasa a una sola fuente cuando la nube tenga 0019 (R11). El
 * correo sale de la sesión, así que se ve aunque el perfil no cargue.
 *
 * Guardar escribe solo lo que cambió: primero nombre y celular (`updateBasics`) y después la foto
 * (`uploadPhoto` o `removePhoto`). Si la foto falla, lo anterior queda guardado, la foto que se ve
 * intacta (Storage pisa el avatar entero o no lo toca, y una foto de antes de 0020 se borra solo
 * después de guardar la ruta nueva) y la hoja sigue abierta con el aviso para reintentar. Un error al
 * guardar muestra el aviso amable. Los errores se registran sin datos (`loggableError`, R7).
 *
 * La foto (0020) vive siempre en la misma ruta (`<id>/avatar`): después de subirla se vuelve a pedir
 * `profiles.photo`, que da una URL firmada nueva y una clave de caché con la versión nueva del objeto;
 * con la ruta sola como clave, `expo-image` seguiría mostrando la foto vieja.
 */
export function useProfileViewModel(
  {
    auth,
    profiles,
  }: {
    auth: Pick<Public<AuthRepository>, 'currentProfile' | 'currentUserEmail' | 'signOut'>;
    profiles: Pick<Public<ProfileRepository>, 'current' | 'updateBasics' | 'uploadPhoto' | 'removePhoto' | 'photo'>;
  },
  { photoPicker = devicePhotoPicker }: { photoPicker?: PhotoPicker } = {},
) {
  const [state, setState] = useState<ProfileState>(initialState);
  /** Espejo síncrono del estado: un segundo toque antes del re-render ya lo ve. */
  const latest = useRef<ProfileState>(initialState);

  const update = useCallback((changes: Partial<ProfileState>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  }, []);
  const updateEdit = (changes: Partial<EditState>) => update({ edit: { ...latest.current.edit, ...changes } });

  /** URL firmada de la foto y su clave de caché; si no se puede firmar, null (el avatar muestra la inicial). */
  const photoOf = useCallback(
    async (photoPath: string | null): Promise<ProfilePhoto | null> => {
      if (photoPath === null) return null;
      try {
        return await profiles.photo(photoPath);
      } catch (e) {
        console.warn('ProfileViewModel.photo:', loggableError(e));
        return null;
      }
    },
    [profiles],
  );

  const load = useCallback(async (): Promise<void> => {
    update({ loading: true, error: null });
    const emailPromise = auth.currentUserEmail().then(
      (email) => email ?? '',
      () => '',
    );
    const travelerPromise = profiles.current().then(
      (traveler): Profile | null => traveler,
      (e: unknown) => {
        console.warn('ProfileViewModel.load (perfil de viajero):', loggableError(e));
        return null;
      },
    );
    let basics: Profile | null = null;
    let basicsError: unknown = null;
    try {
      basics = await auth.currentProfile();
    } catch (e) {
      basicsError = e;
    }
    const traveler = await travelerPromise;
    const email = await emailPromise;
    const profile = basics ?? traveler;
    if (profile === null) {
      console.warn('ProfileViewModel.load:', loggableError(basicsError));
      update({ loading: false, error: LOAD_ERROR, email });
      return;
    }
    const photo = await photoOf(traveler?.photoPath ?? null);
    update({ profile, traveler, ...shownPhoto(photo), loading: false, error: null, email });
  }, [auth, profiles, photoOf, update]);

  /** Abre «Editar perfil» con un borrador de lo que se muestra. */
  const openEdit = () => {
    const profile = latest.current.profile;
    const phone = maskPhone(normalizePhone(profile?.phone ?? ''));
    updateEdit({
      open: true,
      name: profile?.name ?? '',
      phone,
      initialPhone: phone,
      photo: UNCHANGED,
      attempted: false,
      saving: false,
      message: null,
    });
  };

  /** «Cancelar», el velo, el atrás de Android: se descarta el borrador (no mientras guarda). */
  const cancelEdit = () => {
    if (latest.current.edit.saving) return;
    updateEdit({ open: false });
  };

  const setDraftName = (name: string) => updateEdit({ name });
  const setDraftPhone = (text: string) => updateEdit({ phone: maskPhone(text) });

  /**
   * «Tomar foto» / «Elegir de la galería»: la foto queda en el borrador hasta guardar. Elegir una
   * fuente limpia el aviso anterior (p. ej. la cámara negada, si después se cancela la galería).
   */
  const pickPhoto = async (source: PhotoSource): Promise<void> => {
    if (latest.current.edit.saving) return;
    updateEdit({ message: null });
    let result;
    try {
      result = await photoPicker.pick(source);
    } catch (e) {
      console.warn('ProfileViewModel.pickPhoto:', loggableError(e));
      updateEdit({ message: OPEN_FAILED[source] });
      return;
    }
    switch (result.status) {
      case 'canceled':
        return;
      case 'denied':
        updateEdit({ message: source === 'camera' ? CAMERA_DENIED_MESSAGE : LIBRARY_DENIED_MESSAGE });
        return;
      case 'unsupported':
        updateEdit({ message: UNSUPPORTED_MESSAGE });
        return;
      case 'picked':
        updateEdit({ photo: { kind: 'picked', photo: result.photo }, message: null, pop: latest.current.edit.pop + 1 });
    }
  };

  /** «Quitar foto»: en el borrador; si la foto era una recién elegida, vuelve a la de siempre. */
  const removePhoto = () => {
    if (latest.current.edit.saving) return;
    updateEdit({ photo: latest.current.traveler?.photoPath ? { kind: 'removed' } : UNCHANGED, message: null });
  };

  /** Lo que guardó el servidor pasa a ser el perfil (es la fila completa: también el de viajero). */
  const applySaved = (saved: Profile, photo: ProfilePhoto | null) =>
    update({ profile: saved, traveler: saved, ...shownPhoto(photo), error: null });

  /** La foto que se muestra ahora (para guardar el nombre sin tocarla). */
  const currentPhoto = (): ProfilePhoto | null => {
    const { photoUrl, photoKey } = latest.current;
    return photoUrl === null ? null : { url: photoUrl, cacheKey: photoKey ?? photoUrl };
  };

  /** «Guardar cambios». */
  const save = async (): Promise<SaveResult> => {
    const { edit, profile } = latest.current;
    if (!edit.open || edit.saving) return null;
    if (phoneProblem(edit) !== null) {
      updateEdit({ attempted: true, message: null });
      return 'failed';
    }
    const previousName = profile?.name ?? '';
    const name = edit.name.trim() || previousName;
    const changedPhone = phoneChanged(edit);
    const basicsChanged = name !== previousName || changedPhone;
    if (!basicsChanged && edit.photo.kind === 'unchanged') {
      updateEdit({ open: false });
      return 'unchanged';
    }
    updateEdit({ saving: true, attempted: true, message: null });

    if (basicsChanged) {
      const digits = normalizePhone(edit.phone);
      const phone = changedPhone ? (digits === '' ? null : digits) : (profile?.phone ?? null);
      try {
        const saved = await profiles.updateBasics({ name, phone });
        applySaved(saved, currentPhoto());
        // Un reintento (si la foto falla) ya no vuelve a enviar los datos.
        updateEdit({ initialPhone: maskPhone(normalizePhone(saved.phone ?? '')) });
      } catch (e) {
        console.warn('ProfileViewModel.save:', loggableError(e));
        updateEdit({ saving: false, message: SAVE_ERROR });
        return 'failed';
      }
    }

    const photo = edit.photo;
    if (photo.kind === 'picked') {
      let saved: Profile;
      try {
        const bytes = await photoPicker.read(photo.photo);
        saved = await profiles.uploadPhoto({ bytes, contentType: photo.photo.contentType });
      } catch (e) {
        console.warn('ProfileViewModel.save (foto):', loggableError(e));
        updateEdit({ saving: false, message: PHOTO_UPLOAD_ERROR });
        return 'failed';
      }
      // Una URL firmada y una clave NUEVAS (la ruta del avatar no cambió, su versión sí). Si no se
      // puede firmar, se ve la foto local que se acaba de subir, con su URI como clave.
      applySaved(saved, (await photoOf(saved.photoPath)) ?? { url: photo.photo.uri, cacheKey: photo.photo.uri });
    } else if (photo.kind === 'removed') {
      try {
        applySaved(await profiles.removePhoto(), null);
      } catch (e) {
        console.warn('ProfileViewModel.save (quitar foto):', loggableError(e));
        updateEdit({ saving: false, message: PHOTO_REMOVE_ERROR });
        return 'failed';
      }
    }

    update({ avatarPop: latest.current.avatarPop + 1, edit: { ...latest.current.edit, open: false, saving: false, photo: UNCHANGED } });
    return 'saved';
  };

  const [signingOut, setSigningOut] = useState(false);
  /** Espejo síncrono de [signingOut]: un segundo toque antes del re-render ya lo ve. */
  const signingOutRef = useRef(false);

  /**
   * Cierra la sesión (el guard lleva al login). `false` si no se pudo. Mientras dura,
   * [signingOut]: otro pedido no vuelve a llamar a `signOut` y devuelve `null` (ignorado, no
   * es un fallo que haya que avisar).
   */
  const signOut = useCallback(async (): Promise<boolean | null> => {
    if (signingOutRef.current) return null;
    signingOutRef.current = true;
    setSigningOut(true);
    try {
      await auth.signOut();
      return true;
    } catch (e) {
      console.warn('ProfileViewModel.signOut:', loggableError(e));
      return false;
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
    }
  }, [auth]);

  const { profile, traveler, edit, photoKey } = state;
  const name = profile?.name ?? DEFAULT_NAME;
  const hasSavedPhoto = (traveler?.photoPath ?? null) !== null;
  const draftPhoto = edit.photo;
  return {
    profile,
    loading: state.loading,
    /** Mensaje para el usuario si el perfil no se pudo cargar. */
    error: state.error,
    email: state.email,
    name,
    initial: initialOf(name),
    /** «+57 310 456 7890»; null sin teléfono. */
    phone: phoneText(profile?.phone ?? null),
    /** «Viajero desde noviembre de 2026» (Bogotá); null sin fecha de alta. */
    travelerSince: profile?.createdAt ? travelerSinceText(profile.createdAt) : null,
    /** Solo si el perfil de viajero se leyó y le faltan los datos del paso 2. */
    showDetailsNotice: traveler !== null && !traveler.hasTravelerDetails,
    photoUrl: state.photoUrl,
    /**
     * Clave de la caché de la foto: ruta + versión del objeto. La URL firmada cambia en cada carga y
     * la ruta del avatar nunca: ninguna de las dos sirve sola (bajar de nuevo / foto vieja).
     */
    photoKey,
    avatarPop: state.avatarPop,
    /** Sin perfil no hay qué editar (se reintenta la carga). */
    canEdit: profile !== null,
    edit: {
      open: edit.open,
      name: edit.name,
      phone: edit.phone,
      phoneError: edit.attempted ? phoneProblem(edit) : null,
      saving: edit.saving,
      message: edit.message,
      pop: edit.pop,
      initial: initialOf(edit.name.trim() || name),
      hasPhoto: draftPhoto.kind === 'picked' || (draftPhoto.kind === 'unchanged' && hasSavedPhoto),
      photoUri:
        draftPhoto.kind === 'picked' ? draftPhoto.photo.uri : draftPhoto.kind === 'removed' ? null : state.photoUrl,
      photoKey: draftPhoto.kind === 'picked' ? draftPhoto.photo.uri : draftPhoto.kind === 'removed' ? null : photoKey,
    },
    /** Se está cerrando la sesión: el botón se deshabilita y muestra un indicador. */
    signingOut,
    load,
    signOut,
    openEdit,
    cancelEdit,
    setDraftName,
    setDraftPhone,
    pickPhoto,
    removePhoto,
    save,
  };
}

export type ProfileViewModel = ReturnType<typeof useProfileViewModel>;
