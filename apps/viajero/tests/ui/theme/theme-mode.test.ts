import { nextThemeMode, THEME_MODES, themeModeLabel } from '@/ui/theme';

/** Los modos de apariencia en el orden del botón del login (y del segmentado de Perfil, T18). */

test('el orden es Sistema → Claro → Oscuro', () => {
  expect(THEME_MODES).toEqual(['system', 'light', 'dark']);
  expect(THEME_MODES.map(themeModeLabel)).toEqual(['Sistema', 'Claro', 'Oscuro']);
});

test('ciclar pasa al siguiente y del último vuelve al primero', () => {
  expect(nextThemeMode('system')).toBe('light');
  expect(nextThemeMode('light')).toBe('dark');
  expect(nextThemeMode('dark')).toBe('system');
});
