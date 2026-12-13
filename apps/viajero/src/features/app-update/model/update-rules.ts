import type { VersionManifest } from './version-manifest';

/** Entre dos consultas (al volver a primer plano) pasan al menos 6 horas; al abrir la app no cuenta. */
export const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export type UpdateKind = 'optional' | 'mandatory';

/**
 * En qué paso se quedó el último intento: la consulta no respondió, la descarga falló, el instalador no
 * abrió o se cerró sin instalar (la persona canceló o Android no dio permiso; no dice cuál de las dos).
 */
export type UpdateFailure = 'check' | 'download' | 'installer' | 'not-installed';

/**
 * ¿Hay que avisar de [manifest]? Hay versión nueva si su `versionCode` es mayor que el instalado; es
 * obligatoria si el instalado es menor que `minVersionCode`. «Más tarde» oculta esa versión
 * ([postponedVersionCode]) pero no una obligatoria ni una más nueva. null: no hay nada que avisar.
 */
export function updateKind({
  manifest,
  installedVersionCode,
  postponedVersionCode,
}: {
  manifest: VersionManifest;
  installedVersionCode: number;
  postponedVersionCode: number | null;
}): UpdateKind | null {
  if (manifest.versionCode <= installedVersionCode) return null;
  if (installedVersionCode < manifest.minVersionCode) return 'mandatory';
  return postponedVersionCode === manifest.versionCode ? null : 'optional';
}

/**
 * ¿Toca consultar la versión? Siempre al abrir la app; después, como máximo una vez cada 6 horas.
 * Si el reloj retrocedió (la última consulta quedó en el futuro) se consulta ahora.
 */
export function shouldCheck({ now, lastCheckAt, atStart }: { now: number; lastCheckAt: number | null; atStart: boolean }): boolean {
  return atStart || lastCheckAt === null || now - lastCheckAt < 0 || now - lastCheckAt >= CHECK_INTERVAL_MS;
}

/** Nombre del APK en el teléfono. `parseVersionManifest` garantiza que [version] son números y puntos. */
export const apkFileName = (version: string) => `diverso_${version}.apk`;

/** Porcentaje descargado (entero, 0–100). Sin tamaño total (`-1`) no se sabe: 0. */
export function downloadPercent({ bytesWritten, totalBytes }: { bytesWritten: number; totalBytes: number }): number {
  if (totalBytes <= 0) return 0;
  return Math.min(100, Math.floor((bytesWritten / totalBytes) * 100));
}
