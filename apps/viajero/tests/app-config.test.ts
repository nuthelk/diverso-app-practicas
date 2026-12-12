import { darkPalette } from '@/ui/theme';

import appConfig from '../app.json';

/**
 * `app.json`: lo que cambia el binario nativo (pide reconstruir el dev build, OK-3). La foto de
 * perfil (T18, D-f) usa `expo-image-picker`: sus textos de permiso salen en el diálogo del sistema,
 * así que van en español, y el micrófono queda bloqueado porque la app no graba video.
 */

type PluginEntry = string | [string, Record<string, unknown>];

const plugins = appConfig.expo.plugins as PluginEntry[];

function pluginOptions(name: string): Record<string, unknown> | undefined {
  const entry = plugins.find((p) => (Array.isArray(p) ? p[0] : p) === name);
  return Array.isArray(entry) ? entry[1] : undefined;
}

test('expo-image-picker con los permisos de cámara y galería en español y sin micrófono', () => {
  expect(pluginOptions('expo-image-picker')).toEqual({
    photosPermission: 'Diverso usa tu galería solo para elegir la foto de tu perfil.',
    cameraPermission: 'Diverso usa la cámara solo para tomar la foto de tu perfil.',
    microphonePermission: false,
  });
});

test('la splash oscura va sobre el fondo Niebla oscuro (la imagen es transparente), como la primera pantalla', () => {
  const splash = pluginOptions('expo-splash-screen') as { dark: { backgroundColor: string } };
  expect(splash.dark.backgroundColor).toBe(darkPalette.background);
});

test('expo-file-system y expo-image-picker son dependencias directas de la versión del SDK 58', () => {
  const { dependencies } = require('../package.json') as { dependencies: Record<string, string> };
  expect(dependencies['expo-image-picker']).toBe('~58.0.10');
  expect(dependencies['expo-file-system']).toBe('~58.0.15');
});

test('sin @expo-google-fonts/roboto: Niebla usa solo Manrope (OK-2, T20)', () => {
  const { dependencies } = require('../package.json') as { dependencies: Record<string, string> };
  expect(Object.keys(dependencies).filter((name) => name.includes('roboto'))).toEqual([]);
});

test('el APK se instala desde la app: permiso REQUEST_INSTALL_PACKAGES, sin perder los que ya había', () => {
  const permissions = (appConfig.expo.android as { permissions?: string[] }).permissions ?? [];
  expect(permissions).toContain('android.permission.REQUEST_INSTALL_PACKAGES');
});

test('expo-application y expo-intent-launcher (aviso de versión nueva) son dependencias directas del SDK 58', () => {
  const { dependencies } = require('../package.json') as { dependencies: Record<string, string> };
  expect(dependencies['expo-application']).toBe('~58.1.2');
  expect(dependencies['expo-intent-launcher']).toBe('~58.0.3');
});
