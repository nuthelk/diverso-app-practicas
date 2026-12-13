import { URL } from 'react-native-url-polyfill';

/** Los APK solo se descargan de los releases de este repositorio (contrato L3). */
export const APK_URL_PREFIX = 'https://github.com/nuthelk/diverso-app-practicas/releases/';

const APK_URL = new URL(APK_URL_PREFIX);

/**
 * ¿[raw] es una URL de los releases del repositorio? No basta con mirar el prefijo del texto: `releases/../../otro`
 * lo cumple y sale del repositorio. Se parsea y se exige que el parseo no cambie nada (`href === raw`: ni `..`
 * resueltos, ni `\` convertidos en `/`, ni mayúsculas, puertos o usuarios normalizados) y se rechaza cualquier `%2e`
 * (un `..` codificado). Usa el `URL` WHATWG de `react-native-url-polyfill`, no el global: el de React Native es un
 * subconjunto que no normaliza nada, y esta comprobación no puede depender de qué polyfill se instaló antes.
 */
function isRepositoryReleaseUrl(raw: string): boolean {
  if (raw.includes('\\') || /%2e/i.test(raw)) return false;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  return (
    url.protocol === APK_URL.protocol &&
    url.hostname === APK_URL.hostname &&
    url.port === '' &&
    url.username === '' &&
    url.password === '' &&
    url.href === raw &&
    url.pathname.startsWith(APK_URL.pathname)
  );
}

/** `version.json` de la landing: la versión vigente de la app y dónde bajarla. */
export interface VersionManifest {
  /** Nombre visible («1.0.1»): números separados por puntos. También da nombre al APK descargado. */
  readonly version: string;
  /** Entero que sube con cada versión publicada (`android.versionCode` de `app.json`). */
  readonly versionCode: number;
  /** Versión mínima que puede seguir usando la app: por debajo de ella, la actualización es obligatoria. */
  readonly minVersionCode: number;
  readonly apkUrl: string;
  /** Qué cambió, en texto corto. */
  readonly notes: string;
  /** Fecha de publicación en ISO. */
  readonly publishedAt: string;
}

const isCode = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isVersion = (value: unknown): value is string => typeof value === 'string' && /^\d+(\.\d+)+$/.test(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/**
 * Valida lo que respondió la red contra el contrato: enteros, textos no vacíos, una `version` que sirve
 * como nombre de archivo y un `apkUrl` de los releases del repositorio. Devuelve null (se ignora, sin avisar a la persona) si algo no cumple;
 * descarta los campos que no son del contrato.
 */
export function parseVersionManifest(raw: unknown): VersionManifest | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const { version, versionCode, minVersionCode, apkUrl, notes, publishedAt } = raw as Record<string, unknown>;
  if (!isVersion(version) || !isText(notes) || !isText(publishedAt)) return null;
  if (!isCode(versionCode) || !isCode(minVersionCode)) return null;
  if (!isText(apkUrl) || !isRepositoryReleaseUrl(apkUrl)) return null;
  return { version, versionCode, minVersionCode, apkUrl, notes, publishedAt };
}
