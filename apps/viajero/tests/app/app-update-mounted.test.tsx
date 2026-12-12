import { screen } from 'expo-router/testing-library';

import { fetchVersionManifest } from '@/features/app-update/device/fetch-version-manifest';
import { installedVersionCode } from '@/features/app-update/device/installed-version';
import { postponeVersionCode, readPostponedVersionCode } from '@/features/app-update/device/update-storage';
import type { VersionManifest } from '@/features/app-update/model/version-manifest';

import { startApp } from '../support/app';
import { FakeAuth } from '../support/fake-auth';
import { testDependencies } from '../support/test-dependencies';

jest.mock('@/features/app-update/device/apk-installer', () => ({ downloadApk: jest.fn(), openInstaller: jest.fn() }));
jest.mock('@/features/app-update/device/fetch-version-manifest', () => ({ fetchVersionManifest: jest.fn() }));
jest.mock('@/features/app-update/device/installed-version', () => ({ installedVersionCode: jest.fn() }));
jest.mock('@/features/app-update/device/update-storage', () => ({ postponeVersionCode: jest.fn(), readPostponedVersionCode: jest.fn() }));

/**
 * El aviso de versión nueva está montado en la raíz real de la app (`AppRoot`): se ve con o sin
 * sesión, encima de la navegación. Su lógica está en `features/app-update`; aquí, solo el cableado.
 */
const manifest = (over: Partial<VersionManifest> = {}): VersionManifest => ({
  version: '1.0.2',
  versionCode: 3,
  minVersionCode: 1,
  apkUrl: 'https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk',
  notes: 'Ahora puedes comparar planes.',
  publishedAt: '2026-12-11',
  ...over,
});

beforeEach(() => {
  jest.mocked(installedVersionCode).mockReturnValue(2);
  jest.mocked(fetchVersionManifest).mockResolvedValue(manifest());
  jest.mocked(readPostponedVersionCode).mockResolvedValue(null);
  jest.mocked(postponeVersionCode).mockResolvedValue(undefined);
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

test('con sesión, al arrancar consulta la versión y avisa de la nueva', async () => {
  await startApp();

  expect(fetchVersionManifest).toHaveBeenCalled();
  expect(screen.getByText('Hay una versión nueva')).toBeOnTheScreen();
});

test('sin sesión y con una actualización obligatoria, la pantalla que bloquea se ve', async () => {
  jest.mocked(fetchVersionManifest).mockResolvedValue(manifest({ minVersionCode: 3 }));

  await startApp('/', testDependencies({ auth: new FakeAuth({ userId: null }) }));

  expect(screen.getByTestId('app-update-blocking')).toBeOnTheScreen();
  expect(screen.getByText('Hay una versión nueva')).toBeOnTheScreen();
});
