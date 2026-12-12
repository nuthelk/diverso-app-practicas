import AsyncStorage from '@react-native-async-storage/async-storage';

import { postponeVersionCode, readPostponedVersionCode } from '@/features/app-update/device/update-storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  await AsyncStorage.clear();
});
afterEach(() => jest.restoreAllMocks());

test('sin nada guardado no hay versión pospuesta', async () => {
  await expect(readPostponedVersionCode()).resolves.toBeNull();
});

test('«Más tarde» guarda el versionCode en el dispositivo y se lee después', async () => {
  await postponeVersionCode(3);
  await expect(readPostponedVersionCode()).resolves.toBe(3);
});

test('un valor guardado que no es un entero se ignora', async () => {
  await AsyncStorage.setItem('diverso.update.postponedVersionCode', 'hola');
  await expect(readPostponedVersionCode()).resolves.toBeNull();
});

test('si el almacenamiento falla no lanza (leer da null, guardar no hace nada)', async () => {
  jest.spyOn(AsyncStorage, 'getItem').mockRejectedValue(new Error('disk'));
  jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('disk'));
  await expect(readPostponedVersionCode()).resolves.toBeNull();
  await expect(postponeVersionCode(3)).resolves.toBeUndefined();
});
