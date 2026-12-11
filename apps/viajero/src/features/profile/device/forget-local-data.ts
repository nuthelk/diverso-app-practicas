import { Image } from 'expo-image';

import { forgetBetweenScreens } from '@/features/bookings/navigation/between-screens';
import { loggableError } from '@/features/shared/model/error-message';

/**
 * Olvida lo que la app guarda en el teléfono de la persona (T8, al eliminar su cuenta). La sesión de
 * Supabase (AsyncStorage, lo único que se persiste) la borra `signOut`; aquí va el resto:
 * - lo que viaja entre pantallas (la reserva adelantada, con sus datos);
 * - la caché de `expo-image`, que guarda en disco su foto de perfil (con la clave `<id>/avatar#versión`).
 *   `expo-image` no borra una sola clave: se vacía entera; las fotos de los planes se vuelven a bajar.
 *
 * Nunca lanza: si algo no se puede (web sin la caché nativa), lo registra y sigue. El tema no se
 * persiste y lo demás en memoria (comparador, vistas previas de planes) no es de la persona.
 */
export async function forgetLocalUserData(): Promise<void> {
  forgetBetweenScreens();
  const results = await Promise.allSettled([
    (async () => Image.clearMemoryCache())(),
    (async () => Image.clearDiskCache())(),
  ]);
  for (const r of results) {
    if (r.status === 'rejected') console.warn('forgetLocalUserData (caché de imágenes):', loggableError(r.reason));
  }
}
