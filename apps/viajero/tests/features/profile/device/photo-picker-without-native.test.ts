import { devicePhotoPicker } from '@/features/profile/device/photo-picker';

/**
 * Un dev build que todavía no se reconstruyó con `expo-image-picker` (OK-3), o una actualización OTA
 * sobre un binario viejo: el módulo JS lanza al cargarse porque no encuentra el nativo. Importar la
 * pantalla no debe cargarlo (la app se caería al abrir); solo falla «Cambiar foto», y el view model
 * muestra su aviso.
 */
jest.mock('expo-image-picker', () => {
  throw new Error("Cannot find native module 'ExponentImagePicker'");
});

test('importar el selector no carga expo-image-picker; abrir la galería sí, y falla', async () => {
  await expect(devicePhotoPicker.pick('library')).rejects.toThrow('ExponentImagePicker');
  await expect(devicePhotoPicker.pick('camera')).rejects.toThrow('ExponentImagePicker');
});
