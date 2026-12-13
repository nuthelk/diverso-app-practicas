import { Directory, File, Paths } from 'expo-file-system';
import { getContentUriAsync } from 'expo-file-system/legacy';
import { startActivityAsync } from 'expo-intent-launcher';

import { apkFileName, downloadPercent } from '../model/update-rules';
import type { VersionManifest } from '../model/version-manifest';

/** Los APK de esta app en la caché. La 1.0.3 y la 1.0.4 los guardaban como `diverso-<versionCode>.apk`. */
const OWN_FILES = /^diverso(_\d+(\.\d+)+|-\d+)\.apk(\.part)?$/;
const PACKAGE_MIME_TYPE = 'application/vnd.android.package-archive';
/** `Intent.FLAG_GRANT_READ_URI_PERMISSION`: el instalador puede leer el archivo de la app. */
const FLAG_GRANT_READ_URI_PERMISSION = 1;

/** Descargas en curso por `versionCode`: una segunda llamada de la misma versión se une a la primera. */
const inFlight = new Map<number, Promise<string>>();

/**
 * Deja el APK de [manifest] en la caché y devuelve su ubicación. Borra los de versiones anteriores y
 * las descargas a medias; si el de esa versión ya está, lo reutiliza. Baja a un `.part` y lo renombra
 * al terminar: así un corte nunca deja un archivo a medias con el nombre final (que se reutilizaría).
 * Un archivo vacío (el final o lo descargado) nunca se reutiliza ni se promueve: se borra.
 * Si ya hay una descarga de esa versión en curso se devuelve esa misma (dos `.part` no se pisan);
 * [onProgress] recibe el porcentaje (0–100) y solo informa de la descarga que la inició.
 * Si la descarga falla, el error se propaga.
 */
export function downloadApk(manifest: VersionManifest, onProgress: (percent: number) => void): Promise<string> {
  const running = inFlight.get(manifest.versionCode);
  if (running) return running;
  const download = fetchApk(manifest, onProgress).finally(() => inFlight.delete(manifest.versionCode));
  inFlight.set(manifest.versionCode, download);
  return download;
}

async function fetchApk(manifest: VersionManifest, onProgress: (percent: number) => void): Promise<string> {
  const cache = new Directory(Paths.cache);
  const name = apkFileName(manifest.version);
  const target = new File(cache, name);
  for (const entry of cache.list()) {
    if (entry instanceof File && OWN_FILES.test(entry.name) && (entry.name !== name || entry.size <= 0)) entry.delete();
  }

  if (target.exists) {
    onProgress(100);
    return target.uri;
  }

  const partial = new File(cache, `${name}.part`);
  await File.downloadFileAsync(manifest.apkUrl, partial, {
    idempotent: true,
    onProgress: (progress) => onProgress(downloadPercent(progress)),
  });
  if (partial.size <= 0) {
    partial.delete();
    throw new Error('EmptyDownload');
  }
  partial.rename(name);
  return new File(cache, name).uri;
}

/**
 * Abre el instalador de paquetes de Android con el APK de [fileUri]: `ACTION_VIEW` con una URI
 * `content://` (el FileProvider de `expo-file-system`, porque una `file://` no se puede compartir) y
 * permiso de lectura. Resuelve cuando se cierra el instalador; si no se puede abrir, el error se propaga.
 */
export async function openInstaller(fileUri: string): Promise<void> {
  const data = await getContentUriAsync(fileUri);
  await startActivityAsync('android.intent.action.VIEW', {
    data,
    type: PACKAGE_MIME_TYPE,
    flags: FLAG_GRANT_READ_URI_PERMISSION,
  });
}
