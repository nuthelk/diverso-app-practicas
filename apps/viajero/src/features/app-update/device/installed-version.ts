import * as Application from 'expo-application';
import { Platform } from 'react-native';

/**
 * El `versionCode` con el que se compiló la app instalada (`nativeBuildVersion` de `expo-application`:
 * lo lee del paquete nativo, no del `app.json` incrustado). null fuera de Android, donde no hay aviso,
 * o si no es un entero válido.
 */
export function installedVersionCode(): number | null {
  if (Platform.OS !== 'android') return null;
  const code = Number(Application.nativeBuildVersion);
  return Number.isSafeInteger(code) && code > 0 ? code : null;
}
