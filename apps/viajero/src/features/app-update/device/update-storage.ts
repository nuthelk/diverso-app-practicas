import AsyncStorage from '@react-native-async-storage/async-storage';

const POSTPONED_KEY = 'diverso.update.postponedVersionCode';

/** El `versionCode` al que la persona dijo «Más tarde» en este dispositivo, o null. Nunca lanza. */
export async function readPostponedVersionCode(): Promise<number | null> {
  try {
    const stored = await AsyncStorage.getItem(POSTPONED_KEY);
    if (stored === null || !/^\d+$/.test(stored)) return null;
    return Number(stored);
  } catch {
    return null;
  }
}

/** Recuerda en el dispositivo que se pospuso [versionCode]. Si no se puede guardar, no pasa nada: el aviso volverá. */
export async function postponeVersionCode(versionCode: number): Promise<void> {
  try {
    await AsyncStorage.setItem(POSTPONED_KEY, String(versionCode));
  } catch {
    // Sin almacenamiento el aviso reaparece en la próxima consulta; no vale la pena molestar.
  }
}
