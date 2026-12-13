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
      apkUrl: APK_URL,
      notes: RELEASE_NOTES,
      publishedAt: RELEASE_DATE_ISO,
    });
  });

  it('vale lo acordado para la 1.0.5', () => {
    expect(manifest.version).toBe('1.0.5');
    expect(manifest.versionCode).toBe(6);
    expect(manifest.minVersionCode).toBe(1);
    expect(manifest.publishedAt).toBe('2026-12-12');
    expect(manifest.notes).toBe(
      'Mira qué versión tienes y busca actualizaciones desde tu Perfil. El botón de cada plan ahora dice «Reservar y pagar».',
    );
  });

  it('la página, el QR y la app descargan `diverso_<versión>.apk` del release de esa versión (no del «latest», que se mueve)', () => {
    expect(APK_URL).toBe(
      `https://github.com/nuthelk/diverso-app-practicas/releases/download/v${VERSION}/diverso_${VERSION}.apk`,
    );
    expect(manifest.apkUrl).toBe(APK_URL);
  });

  it('la versión mínima no supera la vigente', () => {
    expect(manifest.minVersionCode).toBeLessThanOrEqual(manifest.versionCode);
  });

  it('la fecha de publicación es ISO (AAAA-MM-DD)', () => {
    expect(manifest.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
