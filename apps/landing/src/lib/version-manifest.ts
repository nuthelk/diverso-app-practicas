import { APK_URL, MIN_VERSION_CODE, RELEASE_DATE_ISO, RELEASE_NOTES, VERSION, VERSION_CODE } from '@/config/site';

/** Lo que publica `/version.json` y lee la app del viajero para saber si hay una versión nueva. */
export interface VersionManifest {
  version: string;
  versionCode: number;
  minVersionCode: number;
  apkUrl: string;
  notes: string;
  publishedAt: string;
}

/** Arma el manifiesto con las mismas constantes que usa la página, para que no se desincronicen. */
export function versionManifest(): VersionManifest {
  return {
    version: VERSION,
    versionCode: VERSION_CODE,
    minVersionCode: MIN_VERSION_CODE,
    apkUrl: APK_URL,
    notes: RELEASE_NOTES,
    publishedAt: RELEASE_DATE_ISO,
  };
}
