import {
  apkFileName,
  CHECK_INTERVAL_MS,
  downloadPercent,
  shouldCheck,
  updateKind,
} from '@/features/app-update/model/update-rules';
import type { VersionManifest } from '@/features/app-update/model/version-manifest';

const manifest = (over: Partial<VersionManifest> = {}): VersionManifest => ({
  version: '1.0.2',
  versionCode: 3,
  minVersionCode: 1,
  apkUrl: 'https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk',
  notes: 'Notas',
  publishedAt: '2026-12-11',
  ...over,
});

describe('updateKind: ¿hay versión nueva y es obligatoria?', () => {
  test('hay versión nueva cuando el versionCode remoto es mayor que el instalado', () => {
    expect(updateKind({ manifest: manifest({ versionCode: 3 }), installedVersionCode: 2, postponedVersionCode: null })).toBe('optional');
  });

  test('con el mismo versionCode, o uno menor, no hay nada que avisar', () => {
    expect(updateKind({ manifest: manifest({ versionCode: 2 }), installedVersionCode: 2, postponedVersionCode: null })).toBeNull();
    expect(updateKind({ manifest: manifest({ versionCode: 2 }), installedVersionCode: 5, postponedVersionCode: null })).toBeNull();
  });

  test('es obligatoria cuando el instalado es menor que minVersionCode', () => {
    expect(updateKind({ manifest: manifest({ versionCode: 3, minVersionCode: 3 }), installedVersionCode: 2, postponedVersionCode: null })).toBe('mandatory');
  });

  test('con el instalado igual a minVersionCode sigue siendo opcional', () => {
    expect(updateKind({ manifest: manifest({ versionCode: 3, minVersionCode: 2 }), installedVersionCode: 2, postponedVersionCode: null })).toBe('optional');
  });

  test('«Más tarde» oculta esa versión (versionCode), pero no una más nueva', () => {
    expect(updateKind({ manifest: manifest({ versionCode: 3 }), installedVersionCode: 2, postponedVersionCode: 3 })).toBeNull();
    expect(updateKind({ manifest: manifest({ versionCode: 4 }), installedVersionCode: 2, postponedVersionCode: 3 })).toBe('optional');
  });

  test('una versión obligatoria no se puede posponer', () => {
    expect(updateKind({ manifest: manifest({ versionCode: 3, minVersionCode: 3 }), installedVersionCode: 2, postponedVersionCode: 3 })).toBe('mandatory');
  });
});

describe('shouldCheck: como máximo una vez cada 6 horas, salvo al abrir', () => {
  const now = 1_000_000_000_000;

  test('el intervalo son 6 horas', () => {
    expect(CHECK_INTERVAL_MS).toBe(6 * 60 * 60 * 1000);
  });

  test('al abrir la app siempre se consulta', () => {
    expect(shouldCheck({ now, lastCheckAt: now - 1000, atStart: true })).toBe(true);
    expect(shouldCheck({ now, lastCheckAt: null, atStart: true })).toBe(true);
  });

  test('al volver a primer plano sin consultas previas se consulta', () => {
    expect(shouldCheck({ now, lastCheckAt: null, atStart: false })).toBe(true);
  });

  test('antes de las 6 horas no se vuelve a consultar', () => {
    expect(shouldCheck({ now, lastCheckAt: now - (CHECK_INTERVAL_MS - 1), atStart: false })).toBe(false);
  });

  test('si el reloj retrocedió (la última consulta quedó en el futuro) se consulta ahora', () => {
    expect(shouldCheck({ now, lastCheckAt: now + 1, atStart: false })).toBe(true);
    expect(shouldCheck({ now, lastCheckAt: now + CHECK_INTERVAL_MS * 10, atStart: false })).toBe(true);
  });

  test('a las 6 horas, o después, sí', () => {
    expect(shouldCheck({ now, lastCheckAt: now - CHECK_INTERVAL_MS, atStart: false })).toBe(true);
    expect(shouldCheck({ now, lastCheckAt: now - CHECK_INTERVAL_MS - 1, atStart: false })).toBe(true);
  });
});

describe('apkFileName', () => {
  test('lleva el versionCode para reutilizar la descarga de esa versión y borrar las viejas', () => {
    expect(apkFileName(3)).toBe('diverso-3.apk');
  });
});

describe('downloadPercent', () => {
  test('redondea hacia abajo el porcentaje descargado', () => {
    expect(downloadPercent({ bytesWritten: 0, totalBytes: 200 })).toBe(0);
    expect(downloadPercent({ bytesWritten: 99, totalBytes: 200 })).toBe(49);
    expect(downloadPercent({ bytesWritten: 200, totalBytes: 200 })).toBe(100);
  });

  test('sin tamaño total (-1) no se sabe: 0', () => {
    expect(downloadPercent({ bytesWritten: 500, totalBytes: -1 })).toBe(0);
    expect(downloadPercent({ bytesWritten: 500, totalBytes: 0 })).toBe(0);
  });

  test('nunca pasa de 100', () => {
    expect(downloadPercent({ bytesWritten: 300, totalBytes: 200 })).toBe(100);
  });
});
