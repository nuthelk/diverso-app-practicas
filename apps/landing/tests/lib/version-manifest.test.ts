import { describe, expect, it } from 'vitest';
import { APK_URL, MIN_VERSION_CODE, RELEASE_DATE_ISO, RELEASE_NOTES, VERSION, VERSION_CODE } from '@/config/site';
import { versionManifest } from '@/lib/version-manifest';

describe('versionManifest', () => {
  const manifest = versionManifest();

  it('publica exactamente los campos del contrato, en los tipos esperados', () => {
    expect(Object.keys(manifest).sort()).toEqual(
      ['apkUrl', 'minVersionCode', 'notes', 'publishedAt', 'version', 'versionCode'].sort(),
    );
    expect(typeof manifest.version).toBe('string');
    expect(Number.isInteger(manifest.versionCode)).toBe(true);
    expect(Number.isInteger(manifest.minVersionCode)).toBe(true);
    expect(typeof manifest.apkUrl).toBe('string');
    expect(typeof manifest.notes).toBe('string');
    expect(typeof manifest.publishedAt).toBe('string');
  });

  it('lee los mismos valores que la página (una sola fuente: site.ts)', () => {
    expect(manifest).toEqual({
      version: VERSION,
      versionCode: VERSION_CODE,
      minVersionCode: MIN_VERSION_CODE,
      apkUrl: `https://github.com/nuthelk/diverso-app-practicas/releases/download/v${VERSION}/diverso.apk`,
      notes: RELEASE_NOTES,
      publishedAt: RELEASE_DATE_ISO,
    });
  });

  it('vale lo acordado para la 1.0.2', () => {
    expect(manifest.version).toBe('1.0.2');
    expect(manifest.versionCode).toBe(3);
    expect(manifest.minVersionCode).toBe(1);
    expect(manifest.publishedAt).toBe('2026-12-11');
    expect(manifest.notes).toBe(
      'La app vuelve a conectarse al servidor y, al abrirla, ya no aparece «Antes de continuar» mientras se comprueba que aceptaste los documentos legales.',
    );
  });

  it('apunta al APK del release con etiqueta de esa versión (no al «latest», que se mueve)', () => {
    expect(manifest.apkUrl).toBe('https://github.com/nuthelk/diverso-app-practicas/releases/download/v1.0.2/diverso.apk');
    expect(manifest.apkUrl).not.toBe(APK_URL);
    expect(manifest.apkUrl.startsWith('https://github.com/nuthelk/diverso-app-practicas/releases/')).toBe(true);
  });

  it('la versión mínima no supera la vigente', () => {
    expect(manifest.minVersionCode).toBeLessThanOrEqual(manifest.versionCode);
  });

  it('la fecha de publicación es ISO (AAAA-MM-DD)', () => {
    expect(manifest.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
