import { Platform } from 'react-native';

import { devicePhotoPicker, PHOTO_PICKER_OPTIONS, photoContentType } from '@/features/profile/device/photo-picker';

import { fakeFileSystem, resetFakeFileSystem } from '../../../support/fake-file-system';
import {
  deniedPermission,
  launchCameraAsync,
  launchImageLibraryAsync,
  pickedResult,
  requestCameraPermissionsAsync,
  resetFakeImagePicker,
} from '../../../support/fake-image-picker';

jest.mock('expo-image-picker', () => require('../../../support/fake-image-picker'));
jest.mock('expo-file-system', () => require('../../../support/fake-file-system'));

/**
 * `devicePhotoPicker` (T18, D-f): la cámara o la galería del sistema con `expo-image-picker`
 * (recorte cuadrado, calidad .5) y la lectura de los bytes con `File` de `expo-file-system` (la API
 * nueva). Los dos módulos nativos van con sus dobles.
 */

beforeEach(() => {
  resetFakeImagePicker();
  resetFakeFileSystem();
});

test('opciones del sistema: solo imágenes, recorte cuadrado y calidad .5', () => {
  expect(PHOTO_PICKER_OPTIONS).toEqual({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5 });
});

describe('galería', () => {
  test('abre la galería con las opciones sin pedir permiso y devuelve la foto con su tipo', async () => {
    launchImageLibraryAsync.mockResolvedValueOnce(pickedResult({ uri: 'file:///cache/a.png', mimeType: 'image/png' }));

    await expect(devicePhotoPicker.pick('library')).resolves.toEqual({
      status: 'picked',
      photo: { uri: 'file:///cache/a.png', contentType: 'image/png' },
    });
    expect(launchImageLibraryAsync).toHaveBeenCalledWith(PHOTO_PICKER_OPTIONS);
    expect(requestCameraPermissionsAsync).not.toHaveBeenCalled();
    expect(launchCameraAsync).not.toHaveBeenCalled();
  });

  test('si la persona la cierra sin elegir, «canceled»', async () => {
    await expect(devicePhotoPicker.pick('library')).resolves.toEqual({ status: 'canceled' });
  });

  test('un formato que el bucket no acepta (HEIC) es «unsupported»', async () => {
    launchImageLibraryAsync.mockResolvedValueOnce(pickedResult({ uri: 'file:///cache/a.heic', mimeType: 'image/heic' }));
    await expect(devicePhotoPicker.pick('library')).resolves.toEqual({ status: 'unsupported' });
  });
});

describe('cámara', () => {
  test('pide el permiso y, concedido, abre la cámara con las mismas opciones', async () => {
    launchCameraAsync.mockResolvedValueOnce(pickedResult());

    await expect(devicePhotoPicker.pick('camera')).resolves.toEqual({
      status: 'picked',
      photo: { uri: 'file:///cache/ImagePicker/foto.jpg', contentType: 'image/jpeg' },
    });
    expect(requestCameraPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(launchCameraAsync).toHaveBeenCalledWith(PHOTO_PICKER_OPTIONS);
  });

  test('con el permiso negado no abre la cámara: «denied»', async () => {
    requestCameraPermissionsAsync.mockResolvedValueOnce(deniedPermission);

    await expect(devicePhotoPicker.pick('camera')).resolves.toEqual({ status: 'denied' });
    expect(launchCameraAsync).not.toHaveBeenCalled();
  });

  test('si la cámara falla (un emulador sin cámara), el error sale tal cual', async () => {
    launchCameraAsync.mockRejectedValueOnce(new Error('Camera not available'));
    await expect(devicePhotoPicker.pick('camera')).rejects.toThrow('Camera not available');
  });
});

test('photoContentType: el tipo del sistema, o la extensión si no viene; lo demás, null', () => {
  expect(photoContentType({ uri: 'file:///a', mimeType: 'image/jpeg' })).toBe('image/jpeg');
  expect(photoContentType({ uri: 'file:///a', mimeType: 'image/jpg' })).toBe('image/jpeg');
  expect(photoContentType({ uri: 'file:///a', mimeType: 'image/webp' })).toBe('image/webp');
  expect(photoContentType({ uri: 'file:///cache/a.JPEG' })).toBe('image/jpeg');
  expect(photoContentType({ uri: 'file:///cache/a.png' })).toBe('image/png');
  expect(photoContentType({ uri: 'file:///cache/a.webp?x=1' })).toBe('image/webp');
  expect(photoContentType({ uri: 'file:///cache/a.gif', mimeType: 'image/gif' })).toBeNull();
  expect(photoContentType({ uri: 'file:///cache/sin-extension' })).toBeNull();
});

test('read: los bytes del archivo local con `File` de expo-file-system', async () => {
  const bytes = await devicePhotoPicker.read({ uri: 'file:///cache/a.jpg', contentType: 'image/jpeg' });
  expect(bytes).toBe(fakeFileSystem.bytes);
  expect(fakeFileSystem.reads).toEqual(['file:///cache/a.jpg']);
});

test('read en web (expo-file-system no corre ahí): los bytes de la URL `blob:` que da el navegador', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  const bytes = new Uint8Array([9]).buffer;
  const fetchSpy = jest.fn(async () => ({ arrayBuffer: async () => bytes }));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchSpy as unknown as typeof fetch;
  try {
    await expect(devicePhotoPicker.read({ uri: 'blob:http://localhost/1', contentType: 'image/png' })).resolves.toBe(bytes);
    expect(fetchSpy).toHaveBeenCalledWith('blob:http://localhost/1');
    expect(fakeFileSystem.reads).toEqual([]);
  } finally {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  }
});
