import type { ImagePickerResult } from 'expo-image-picker';

/**
 * Reemplazo de `expo-image-picker` (módulo nativo) en Jest. Uso, en el archivo de test:
 *
 *   jest.mock('expo-image-picker', () => require('<ruta>/support/fake-image-picker'));
 *
 * Por defecto el permiso de la cámara está concedido y las dos pantallas del sistema se cancelan;
 * cada prueba elige la respuesta con `mockResolvedValueOnce(pickedResult(…))`.
 */

/** Lo que devuelve el sistema cuando la persona cierra la cámara o la galería sin elegir. */
export const canceledResult: ImagePickerResult = { canceled: true, assets: null };

/** Una foto elegida (ya recortada en cuadrado por el sistema). */
export function pickedResult({
  uri = 'file:///cache/ImagePicker/foto.jpg',
  mimeType = 'image/jpeg' as string | undefined,
}: { uri?: string; mimeType?: string | undefined } = {}): ImagePickerResult {
  return { canceled: false, assets: [{ uri, width: 600, height: 600, mimeType, type: 'image' }] };
}

const granted = { granted: true, status: 'granted', canAskAgain: true, expires: 'never' } as const;

/** Un permiso negado (la persona tocó «No permitir»). */
export const deniedPermission = { granted: false, status: 'denied', canAskAgain: true, expires: 'never' } as const;

export const requestCameraPermissionsAsync = jest.fn(async (): Promise<{ granted: boolean }> => granted);
export const launchCameraAsync = jest.fn(async (_options?: unknown): Promise<ImagePickerResult> => canceledResult);
export const launchImageLibraryAsync = jest.fn(async (_options?: unknown): Promise<ImagePickerResult> => canceledResult);

/** Vuelve a los valores por defecto (llamar en `beforeEach`). */
export function resetFakeImagePicker() {
  requestCameraPermissionsAsync.mockReset().mockResolvedValue(granted);
  launchCameraAsync.mockReset().mockResolvedValue(canceledResult);
  launchImageLibraryAsync.mockReset().mockResolvedValue(canceledResult);
}
