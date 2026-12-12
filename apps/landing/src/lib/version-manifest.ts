import { MIN_VERSION_CODE, RELEASE_DATE_ISO, RELEASE_NOTES, VERSION, VERSION_CODE } from '@/config/site';

/** Lo que publica `/version.json` y lee la app del viajero para saber si hay una versión nueva. */
export interface VersionManifest {
  version: string;
  versionCode: number;
  minVersionCode: number;
  apkUrl: string;
  notes: string;
  publishedAt: string;
}

/**
 * APK del release con etiqueta de esa versión (`v${VERSION}`): la app lo guarda como `diverso-<versionCode>.apk`,
 * así que no puede apuntar al «latest», que se mueve cuando se publica otra versión.
 */
const taggedApkUrl = `https://github.com/nuthelk/diverso-app-practicas/releases/download/v${VERSION}/diverso.apk`;

/** Arma el manifiesto con las mismas constantes que usa la página, para que no se desincronicen. */
export function versionManifest(): VersionManifest {
  return {
    version: VERSION,
    versionCode: VERSION_CODE,
    minVersionCode: MIN_VERSION_CODE,
    apkUrl: taggedApkUrl,
    notes: RELEASE_NOTES,
    publishedAt: RELEASE_DATE_ISO,
  };
}
