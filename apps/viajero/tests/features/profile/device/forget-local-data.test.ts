import { Image } from 'expo-image';

import { preloadBooking, preloadedBooking, returnResult, takeResult } from '@/features/bookings/navigation/between-screens';
import { forgetLocalUserData } from '@/features/profile/device/forget-local-data';

import { testBooking } from '../../../support/fake-booking-repository';

/**
 * Lo que la app guarda en el teléfono de la persona y se olvida al eliminar la cuenta (T8). La sesión
 * de Supabase (AsyncStorage) la borra `signOut`; aquí va el resto: la reserva adelantada entre
 * pantallas y la caché de `expo-image`, que guarda su foto de perfil en disco.
 */
afterEach(() => jest.restoreAllMocks());

test('olvida la reserva adelantada y los resultados entre pantallas, y vacía la caché de imágenes', async () => {
  const disk = jest.spyOn(Image, 'clearDiskCache').mockResolvedValue(true);
  const memory = jest.spyOn(Image, 'clearMemoryCache').mockResolvedValue(true);
  const booking = testBooking({ id: 'res-9' });
  preloadBooking(booking);
  returnResult('/reservas/res-9', true);

  await forgetLocalUserData();

  expect(preloadedBooking('res-9')).toBeNull();
  expect(takeResult('/reservas/res-9')).toBeUndefined();
  expect(disk).toHaveBeenCalledTimes(1);
  expect(memory).toHaveBeenCalledTimes(1);
});

test('si la caché de imágenes no se puede vaciar (web, sin módulo nativo), sigue sin lanzar', async () => {
  jest.spyOn(Image, 'clearDiskCache').mockRejectedValue(new Error('sin módulo nativo'));
  jest.spyOn(Image, 'clearMemoryCache').mockImplementation(() => {
    throw new Error('sin módulo nativo');
  });
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  preloadBooking(testBooking({ id: 'res-9' }));

  await expect(forgetLocalUserData()).resolves.toBeUndefined();

  expect(preloadedBooking('res-9')).toBeNull();
  expect(warn).toHaveBeenCalled();
});
