import { Platform } from 'react-native';

import { installedVersionCode, installedVersionName } from '@/features/app-update/device/installed-version';

const mockApplication = { nativeBuildVersion: '2' as string | null, nativeApplicationVersion: '1.0.1' as string | null };
jest.mock('expo-application', () => ({
  get nativeBuildVersion() {
    return mockApplication.nativeBuildVersion;
  },
  get nativeApplicationVersion() {
    return mockApplication.nativeApplicationVersion;
  },
}));

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.2.3' } } }));

const originalOS = Platform.OS;
afterEach(() => {
  Platform.OS = originalOS;
  mockApplication.nativeBuildVersion = '2';
  mockApplication.nativeApplicationVersion = '1.0.1';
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

test('el nombre de la versión sale del paquete instalado, no del `app.json` incrustado', () => {
  mockApplication.nativeApplicationVersion = '9.8.7';
  expect(installedVersionName()).toBe('9.8.7');
});

test('en la web no hay paquete nativo: vale la versión con la que se compiló', () => {
  mockApplication.nativeApplicationVersion = null;
  expect(installedVersionName()).toBe('1.2.3');
});
