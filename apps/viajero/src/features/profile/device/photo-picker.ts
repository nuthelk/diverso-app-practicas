import { File } from 'expo-file-system';
import type { ImagePickerAsset, ImagePickerOptions } from 'expo-image-picker';
import { Platform } from 'react-native';

import type { ProfilePhotoType } from '@/core';

/** «Tomar foto» o «Elegir de la galería». */
export type PhotoSource = 'camera' | 'library';

/** Una foto elegida en el teléfono, todavía sin subir. */
export interface PickedPhoto {
  /** Archivo local que dejó el sistema (en la caché de la app). */
  uri: string;
  contentType: ProfilePhotoType;
}

/**
 * - `picked`: hay foto.
 * - `canceled`: la persona cerró la cámara o la galería sin elegir.
 * - `denied`: no dio el permiso de la cámara.
 * - `unsupported`: el formato no es uno de los que acepta el bucket (JPG, PNG, WebP).
 */
export type PickPhotoResult =
  | { status: 'picked'; photo: PickedPhoto }
  | { status: 'canceled' }
  | { status: 'denied' }
  | { status: 'unsupported' };

/** La cámara y la galería del teléfono (se inyecta para probar el view model sin módulos nativos). */
export interface PhotoPicker {
  /** Abre la pantalla del sistema; si falla (sin cámara…), lanza. */
  pick(source: PhotoSource): Promise<PickPhotoResult>;
  /** Los bytes del archivo, para subirlo. */
  read(photo: PickedPhoto): Promise<ArrayBuffer>;
}

/**
 * Solo imágenes, recortadas en cuadrado (el avatar es redondo) y comprimidas a .5 (D-f):
 * `mediaTypes: ['images']` porque `MediaTypeOptions` está deprecado; `aspect` solo lo usa Android
 * (iOS recorta cuadrado igual).
 */
export const PHOTO_PICKER_OPTIONS: ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.5,
};

const TYPE_BY_MIME: Record<string, ProfilePhotoType> = {
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/png': 'image/png',
  'image/webp': 'image/webp',
};

const TYPE_BY_EXTENSION: Record<string, ProfilePhotoType> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/**
 * El tipo de la foto para la subida: el que informa el sistema o, si no viene, el de la extensión
 * del archivo. Lo que el bucket no acepta (HEIC, GIF…) da null.
 */
export function photoContentType(asset: Pick<ImagePickerAsset, 'uri' | 'mimeType'>): ProfilePhotoType | null {
  if (asset.mimeType) return TYPE_BY_MIME[asset.mimeType.toLowerCase()] ?? null;
  const extension = /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(asset.uri)?.[1]?.toLowerCase();
  return extension ? (TYPE_BY_EXTENSION[extension] ?? null) : null;
}

/**
 * Cámara y galería con `expo-image-picker` (módulo nativo: pide el dev build reconstruido, OK-3).
 * La galería no pide permiso: Android usa su selector de fotos y iOS el suyo, que no dan acceso a
 * toda la biblioteca. La cámara sí lo pide cada vez (el sistema solo muestra el diálogo la primera).
 * Los bytes se leen con `File` de `expo-file-system` (la API vieja lanza salvo desde `/legacy`); en
 * web, que no tiene `expo-file-system`, con `fetch` de la URL que da el navegador.
 *
 * `expo-image-picker` se carga al usarlo, no al importar: su módulo busca el nativo al cargarse y
 * lanza si no está, así que con un dev build sin reconstruir (o una actualización OTA sobre un
 * binario viejo) la app no se cae al abrir Perfil; solo falla «Cambiar foto», con su aviso.
 */
export const devicePhotoPicker: PhotoPicker = {
  async pick(source) {
    // `require` y no `import()`: Jest (sin módulos ESM) no resuelve la importación dinámica. Mismo
    // patrón que `react-native-webview` en `WompiPaymentModal.native`.
    const ImagePicker = require('expo-image-picker') as typeof import('expo-image-picker');
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) return { status: 'denied' };
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(PHOTO_PICKER_OPTIONS)
        : await ImagePicker.launchImageLibraryAsync(PHOTO_PICKER_OPTIONS);
    const asset = result.canceled ? undefined : result.assets[0];
    if (asset === undefined) return { status: 'canceled' };
    const contentType = photoContentType(asset);
    return contentType === null ? { status: 'unsupported' } : { status: 'picked', photo: { uri: asset.uri, contentType } };
  },
  // En web expo-file-system no funciona («not supported on web»): el selector da una URL `blob:`.
  read: async (photo) =>
    Platform.OS === 'web' ? (await fetch(photo.uri)).arrayBuffer() : new File(photo.uri).arrayBuffer(),
};
