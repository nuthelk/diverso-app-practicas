import * as IntentLauncher from 'expo-intent-launcher';

import { downloadApk, openInstaller } from '@/features/app-update/device/apk-installer';
import type { VersionManifest } from '@/features/app-update/model/version-manifest';

/**
 * Descarga del APK a la caché (con progreso) y apertura del instalador de Android. Los módulos
 * nativos se reemplazan por dobles: un sistema de archivos en memoria y el lanzador de intents.
 */
const mockFs = {
  /** Archivos de la caché: nombre → bytes. */
  files: new Map<string, number>(),
  downloads: [] as { url: string; to: string }[],
  /** Si no es null, la descarga lo lanza después de escribir `partialBytes`. */
  downloadFailure: null as unknown,
  progress: [] as { bytesWritten: number; totalBytes: number }[],
  /** Bytes que deja una descarga exitosa (0: respuesta 2xx con el cuerpo vacío). */
  downloadedBytes: 1000,
  /** Si no es null, la descarga espera a que se resuelva antes de terminar. */
  downloadGate: null as Promise<void> | null,
};

jest.mock('expo-file-system', () => {
  const CACHE = 'file:///cache/';
  const nameOf = (uri: string) => uri.slice(CACHE.length);
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p, i) => (typeof p === 'string' ? p : i === 0 ? p.uri : '')).join('');
    }
    get name() {
      return nameOf(this.uri);
    }
    get exists() {
      return mockFs.files.has(this.name);
    }
    get size() {
      return mockFs.files.get(this.name) ?? 0;
    }
    delete() {
      mockFs.files.delete(this.name);
    }
    rename(newName: string) {
      // Como el módulo nativo: no sobrescribe un destino que ya existe.
      if (mockFs.files.has(newName)) throw new Error(`Destination already exists: ${newName}`);
      const bytes = mockFs.files.get(this.name) ?? 0;
      mockFs.files.delete(this.name);
      mockFs.files.set(newName, bytes);
      this.uri = CACHE + newName;
    }
    static async downloadFileAsync(
      url: string,
      destination: File,
      options: { idempotent?: boolean; onProgress?: (p: { bytesWritten: number; totalBytes: number }) => void },
    ) {
      mockFs.downloads.push({ url, to: destination.name });
      for (const p of mockFs.progress) options.onProgress?.(p);
      mockFs.files.set(destination.name, 50);
      if (mockFs.downloadFailure !== null) throw mockFs.downloadFailure;
      await mockFs.downloadGate;
      mockFs.files.set(destination.name, mockFs.downloadedBytes);
      return destination;
    }
  }
  class Directory {
    uri = CACHE;
    list() {
      return [...mockFs.files.keys()].map((name) => new File(CACHE + name));
    }
  }
  return { File, Directory, Paths: { cache: new Directory() } };
});
jest.mock('expo-file-system/legacy', () => ({
  getContentUriAsync: jest.fn(async (uri: string) => uri.replace('file:///cache/', 'content://com.diversoapp.viajero.FileSystemFileProvider/cached_expo_files/')),
}));
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn(async () => ({ resultCode: 0 })) }));

const manifest: VersionManifest = {
  version: '1.0.2',
  versionCode: 3,
  minVersionCode: 1,
  apkUrl: 'https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk',
  notes: 'Notas',
  publishedAt: '2026-12-11',
};

beforeEach(() => {
  mockFs.files = new Map();
  mockFs.downloads = [];
  mockFs.downloadFailure = null;
  mockFs.progress = [];
  mockFs.downloadedBytes = 1000;
  mockFs.downloadGate = null;
  jest.clearAllMocks();
});

describe('downloadApk', () => {
  test('descarga el APK a la caché como `diverso_<versión>.apk` y devuelve su ubicación', async () => {
    const uri = await downloadApk(manifest, () => {});
    expect(mockFs.downloads).toEqual([{ url: manifest.apkUrl, to: 'diverso_1.0.2.apk.part' }]);
    expect(uri).toBe('file:///cache/diverso_1.0.2.apk');
    expect([...mockFs.files.keys()]).toEqual(['diverso_1.0.2.apk']);
  });

  test('informa el progreso en porcentaje', async () => {
    mockFs.progress = [
      { bytesWritten: 250, totalBytes: 1000 },
      { bytesWritten: 1000, totalBytes: 1000 },
    ];
    const seen: number[] = [];
    await downloadApk(manifest, (percent) => seen.push(percent));
    expect(seen).toEqual([25, 100]);
  });

  test('reutiliza el archivo ya descargado de la misma versión sin volver a bajarlo', async () => {
    mockFs.files.set('diverso_1.0.2.apk', 1000);
    const seen: number[] = [];
    const uri = await downloadApk(manifest, (percent) => seen.push(percent));
    expect(uri).toBe('file:///cache/diverso_1.0.2.apk');
    expect(mockFs.downloads).toEqual([]);
    expect(seen).toEqual([100]);
  });

  test('borra los APK de versiones anteriores y las descargas a medias, y deja lo que no es suyo', async () => {
    mockFs.files.set('diverso_1.0.1.apk', 900);
    mockFs.files.set('diverso_1.0.0.apk', 800);
    mockFs.files.set('diverso_1.0.1.apk.part', 10);
    mockFs.files.set('foto.jpg', 5);
    await downloadApk(manifest, () => {});
    expect([...mockFs.files.keys()].sort()).toEqual(['diverso_1.0.2.apk', 'foto.jpg']);
  });

  test('también borra los que dejaron la 1.0.3 y la 1.0.4, que los guardaban como `diverso-<versionCode>.apk`', async () => {
    mockFs.files.set('diverso-5.apk', 900);
    mockFs.files.set('diverso-5.apk.part', 10);
    await downloadApk(manifest, () => {});
    expect([...mockFs.files.keys()]).toEqual(['diverso_1.0.2.apk']);
  });

  test('un archivo vacío de esa versión no se reutiliza: se borra y se vuelve a descargar', async () => {
    mockFs.files.set('diverso_1.0.2.apk', 0);
    const uri = await downloadApk(manifest, () => {});
    expect(uri).toBe('file:///cache/diverso_1.0.2.apk');
    expect(mockFs.downloads).toEqual([{ url: manifest.apkUrl, to: 'diverso_1.0.2.apk.part' }]);
    expect([...mockFs.files.entries()]).toEqual([['diverso_1.0.2.apk', 1000]]);
  });

  test('una respuesta con el cuerpo vacío es una descarga fallida: no queda ni el .part ni el nombre final', async () => {
    mockFs.downloadedBytes = 0;
    await expect(downloadApk(manifest, () => {})).rejects.toThrow();
    expect([...mockFs.files.keys()]).toEqual([]);
  });

  test('tras una respuesta vacía, reintentar descarga bien', async () => {
    mockFs.downloadedBytes = 0;
    await expect(downloadApk(manifest, () => {})).rejects.toThrow();
    mockFs.downloadedBytes = 1000;
    await expect(downloadApk(manifest, () => {})).resolves.toBe('file:///cache/diverso_1.0.2.apk');
    expect([...mockFs.files.entries()]).toEqual([['diverso_1.0.2.apk', 1000]]);
  });

  test('dos descargas de la misma versión a la vez comparten una sola: un solo .part', async () => {
    let release!: () => void;
    mockFs.downloadGate = new Promise<void>((resolve) => (release = resolve));
    const first = downloadApk(manifest, () => {});
    const second = downloadApk(manifest, () => {});
    release();
    await expect(Promise.all([first, second])).resolves.toEqual(['file:///cache/diverso_1.0.2.apk', 'file:///cache/diverso_1.0.2.apk']);
    expect(mockFs.downloads).toHaveLength(1);
    expect([...mockFs.files.entries()]).toEqual([['diverso_1.0.2.apk', 1000]]);
  });

  test('terminada (o fallida) una descarga, la siguiente de esa versión ya no comparte la anterior', async () => {
    mockFs.downloadFailure = new Error('UnableToDownload');
    await expect(downloadApk(manifest, () => {})).rejects.toThrow('UnableToDownload');
    mockFs.downloadFailure = null;
    await downloadApk(manifest, () => {});
    expect(mockFs.downloads).toHaveLength(2);
  });

  test('si la descarga falla no queda un archivo a medias con el nombre final y el error se propaga', async () => {
    mockFs.downloadFailure = new Error('UnableToDownload');
    await expect(downloadApk(manifest, () => {})).rejects.toThrow('UnableToDownload');
    expect(mockFs.files.has('diverso_1.0.2.apk')).toBe(false);
  });

  test('tras un fallo, reintentar vuelve a descargar desde cero', async () => {
    mockFs.downloadFailure = new Error('UnableToDownload');
    await expect(downloadApk(manifest, () => {})).rejects.toThrow();
    mockFs.downloadFailure = null;
    await expect(downloadApk(manifest, () => {})).resolves.toBe('file:///cache/diverso_1.0.2.apk');
    expect(mockFs.files.get('diverso_1.0.2.apk')).toBe(1000);
  });
});

describe('openInstaller', () => {
  test('abre el instalador de Android con la URI content:// del archivo, su tipo y el permiso de lectura', async () => {
    await openInstaller('file:///cache/diverso_1.0.2.apk');
    expect(IntentLauncher.startActivityAsync).toHaveBeenCalledTimes(1);
    expect(IntentLauncher.startActivityAsync).toHaveBeenCalledWith('android.intent.action.VIEW', {
      data: 'content://com.diversoapp.viajero.FileSystemFileProvider/cached_expo_files/diverso_1.0.2.apk',
      type: 'application/vnd.android.package-archive',
      // FLAG_GRANT_READ_URI_PERMISSION
      flags: 1,
    });
  });

  test('si no se puede abrir el instalador, el error se propaga', async () => {
    jest.mocked(IntentLauncher.startActivityAsync).mockRejectedValueOnce(new Error('ActivityNotFound'));
    await expect(openInstaller('file:///cache/diverso_1.0.2.apk')).rejects.toThrow('ActivityNotFound');
  });
});
