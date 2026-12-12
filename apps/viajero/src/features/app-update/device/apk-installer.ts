import { Directory, File, Paths } from 'expo-file-system';
import { getContentUriAsync } from 'expo-file-system/legacy';
import { startActivityAsync } from 'expo-intent-launcher';

import { apkFileName, downloadPercent } from '../model/update-rules';
import type { VersionManifest } from '../model/version-manifest';

const OWN_FILES = /^diverso-\d+\.apk(\.part)?$/;
const PACKAGE_MIME_TYPE = 'application/vnd.android.package-archive';
/** `Intent.FLAG_GRANT_READ_URI_PERMISSION`: el instalador puede leer el archivo de la app. */
const FLAG_GRANT_READ_URI_PERMISSION = 1;

/**
 * Deja el APK de [manifest] en la caché y devuelve su ubicación. Borra los de versiones anteriores y
 * las descargas a medias; si el de esa versión ya está, lo reutiliza. Baja a un `.part` y lo renombra
 * al terminar: así un corte nunca deja un archivo a medias con el nombre final (que se reutilizaría).
 * [onProgress] recibe el porcentaje (0–100). Si la descarga falla, el error se propaga.
 */
export async function downloadApk(manifest: VersionManifest, onProgress: (percent: number) => void): Promise<string> {
  const cache = new Directory(Paths.cache);
  const name = apkFileName(manifest.versionCode);
  for (const entry of cache.list()) {
    if (entry instanceof File && entry.name !== name && OWN_FILES.test(entry.name)) entry.delete();
  }

  const target = new File(cache, name);
  if (target.exists && target.size > 0) {
    onProgress(100);
    return target.uri;
  }

  const partial = new File(cache, `${name}.part`);
  await File.downloadFileAsync(manifest.apkUrl, partial, {
    idempotent: true,
    onProgress: (progress) => onProgress(downloadPercent(progress)),
  });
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
