import { APK_URL_PREFIX, parseVersionManifest } from '@/features/app-update/model/version-manifest';

/**
 * `version.json` de la landing (contrato L3): se valida a la entrada, sin confiar en la red. Lo que no
 * cumple el contrato se ignora sin avisar a la persona (null).
 */
const valid = {
  version: '1.0.1',
  versionCode: 2,
  minVersionCode: 1,
  apkUrl: 'https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk',
  notes: 'Mejoras y correcciones.',
  publishedAt: '2026-12-11',
};

describe('parseVersionManifest', () => {
  test('un manifiesto válido se devuelve tal cual', () => {
    expect(parseVersionManifest(valid)).toEqual(valid);
  });

  test('descarta los campos que no son del contrato', () => {
    expect(parseVersionManifest({ ...valid, extra: 'x' })).toEqual(valid);
  });

  test('el prefijo permitido es el de los releases del repositorio', () => {
    expect(APK_URL_PREFIX).toBe('https://github.com/nuthelk/diverso-app-practicas/releases/');
  });

  test.each([
    ['null', null],
    ['un texto', 'version'],
    ['un arreglo', [valid]],
    ['un número', 3],
    ['undefined', undefined],
  ])('si no es un objeto (%s) se ignora', (_name, raw) => {
    expect(parseVersionManifest(raw)).toBeNull();
  });

  test.each(['version', 'versionCode', 'minVersionCode', 'apkUrl', 'notes', 'publishedAt'])('sin «%s» se ignora', (field) => {
    const { [field]: _removed, ...rest } = valid as Record<string, unknown>;
    expect(parseVersionManifest(rest)).toBeNull();
  });

  test.each([
    ['versionCode', '2'],
    ['versionCode', 2.5],
    ['versionCode', Number.NaN],
    ['versionCode', Number.POSITIVE_INFINITY],
    ['versionCode', -1],
    ['minVersionCode', '1'],
    ['minVersionCode', 1.1],
    ['minVersionCode', -1],
  ])('«%s» debe ser un entero: %p se ignora', (field, value) => {
    expect(parseVersionManifest({ ...valid, [field]: value })).toBeNull();
  });

  test.each(['../1.0.5', '1.0/5', '1.0.5 beta', 'v1.0.5', '1', '1..5', '1.0.5.'])(
    'la versión da nombre al archivo: %p no son números separados por puntos y se ignora',
    (version) => {
      expect(parseVersionManifest({ ...valid, version })).toBeNull();
    },
  );

  test.each(['version', 'apkUrl', 'notes', 'publishedAt'])('«%s» vacío, en blanco o que no es texto se ignora', (field) => {
    expect(parseVersionManifest({ ...valid, [field]: '' })).toBeNull();
    expect(parseVersionManifest({ ...valid, [field]: '   ' })).toBeNull();
    expect(parseVersionManifest({ ...valid, [field]: 7 })).toBeNull();
  });

  test.each([
    'http://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk',
    'https://github.com/otra-cuenta/diverso-app-practicas/releases/latest/download/diverso.apk',
    'https://github.com/nuthelk/diverso-app-practicas/raw/main/diverso.apk',
    'https://evil.example/https://github.com/nuthelk/diverso-app-practicas/releases/x.apk',
    'https://github.com.evil.example/nuthelk/diverso-app-practicas/releases/x.apk',
    ' https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk',
  ])('un apkUrl fuera de los releases del repositorio se ignora: %s', (apkUrl) => {
    expect(parseVersionManifest({ ...valid, apkUrl })).toBeNull();
  });

  it.each([
    'releases/../../evil/repo/releases/download/v1/x.apk',
    'releases/%2e%2e/%2e%2e/evil/repo/x.apk',
    `releases/..${'\\'}..${'\\'}evil${'\\'}x.apk`,
  ])('rechaza un apkUrl que sale de los releases con segmentos de ruta: %s', (tail) => {
    expect(parseVersionManifest({ ...valid, apkUrl: `https://github.com/nuthelk/diverso-app-practicas/${tail}` })).toBeNull();
  });

  it.each([
    'https://github.com@evil.com/nuthelk/diverso-app-practicas/releases/x.apk',
    'https://github.com/nuthelk/diverso-app-practicas-evil/releases/x.apk',
    'http://github.com/nuthelk/diverso-app-practicas/releases/x.apk',
    'https://github.com:8443/nuthelk/diverso-app-practicas/releases/x.apk',
  ])('rechaza otro host, otro repo, http u otro puerto: %s', (apkUrl) => {
    expect(parseVersionManifest({ ...valid, apkUrl })).toBeNull();
  });

  test('un apkUrl de un release con etiqueta también vale', () => {
    const apkUrl = 'https://github.com/nuthelk/diverso-app-practicas/releases/download/v1.0.5/diverso_1.0.5.apk';
    expect(parseVersionManifest({ ...valid, apkUrl })?.apkUrl).toBe(apkUrl);
  });
});
