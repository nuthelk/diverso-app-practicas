import { diversoConfig } from '@/core';
import { fetchVersionManifest } from '@/features/app-update/device/fetch-version-manifest';

const valid = {
  version: '1.0.1',
  versionCode: 2,
  minVersionCode: 1,
  apkUrl: 'https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk',
  notes: 'Notas',
  publishedAt: '2026-12-11',
};

const respond = (body: unknown, init: { ok?: boolean } = {}) =>
  ({ ok: init.ok ?? true, json: async () => body }) as unknown as Response;

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('pide la URL del manifiesto de la configuración y devuelve el manifiesto válido', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(respond(valid));
  await expect(fetchVersionManifest()).resolves.toEqual(valid);
  expect(fetchMock.mock.calls[0][0]).toBe(diversoConfig.versionManifestUrl);
});

test('una respuesta que no es 2xx se ignora', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(respond(valid, { ok: false }));
  await expect(fetchVersionManifest()).resolves.toBeNull();
});

test('un JSON inválido (no se puede leer) se ignora', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => {
      throw new SyntaxError('Unexpected token');
    },
  } as unknown as Response);
  await expect(fetchVersionManifest()).resolves.toBeNull();
});

test('un manifiesto que no cumple el contrato se ignora', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(respond({ ...valid, apkUrl: 'https://evil.example/diverso.apk' }));
  await expect(fetchVersionManifest()).resolves.toBeNull();
});

test('sin red no lanza: devuelve null', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
  await expect(fetchVersionManifest()).resolves.toBeNull();
});

test('si no responde a tiempo aborta la consulta y devuelve null', async () => {
  jest.useFakeTimers();
  jest.spyOn(globalThis, 'fetch').mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      }),
  );
  const result = fetchVersionManifest();
  await jest.advanceTimersByTimeAsync(60_000);
  await expect(result).resolves.toBeNull();
});
