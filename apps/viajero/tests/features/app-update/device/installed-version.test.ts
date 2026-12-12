import { Platform } from 'react-native';

import { installedVersionCode } from '@/features/app-update/device/installed-version';

const mockApplication = { nativeBuildVersion: '2' as string | null };
jest.mock('expo-application', () => ({
  get nativeBuildVersion() {
    return mockApplication.nativeBuildVersion;
  },
}));

const originalOS = Platform.OS;
afterEach(() => {
  Platform.OS = originalOS;
  mockApplication.nativeBuildVersion = '2';
});

test('en Android lee el versionCode nativo como entero', () => {
  Platform.OS = 'android';
  mockApplication.nativeBuildVersion = '17';
  expect(installedVersionCode()).toBe(17);
});

test.each(['ios', 'web'] as const)('en %s no hay aviso: null', (os) => {
  Platform.OS = os;
  expect(installedVersionCode()).toBeNull();
});

test.each([null, '', 'abc', '2.5', '0', '-3'])('un versionCode nativo no válido (%p) es null', (value) => {
  Platform.OS = 'android';
  mockApplication.nativeBuildVersion = value;
  expect(installedVersionCode()).toBeNull();
});
