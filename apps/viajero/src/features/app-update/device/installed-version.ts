import * as Application from 'expo-application';
import Constants from 'expo-constants';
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

/**
 * El nombre de la versión instalada («1.0.4»), leído del paquete nativo. En la web no hay paquete: vale la
 * versión del `app.json` con la que se compiló.
 */
export function installedVersionName(): string {
  return Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '—';
}
