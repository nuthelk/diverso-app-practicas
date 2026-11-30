import type { ThemeMode } from './ThemeProvider';

/** Los modos de apariencia en el orden de la interfaz: el botón del login los cicla así. */
export const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark'];

const LABELS: Record<ThemeMode, string> = { system: 'Sistema', light: 'Claro', dark: 'Oscuro' };

/** Nombre del modo para la persona usuaria («Sistema», «Claro», «Oscuro»). */
export function themeModeLabel(mode: ThemeMode): string {
  return LABELS[mode];
}

/** El modo que sigue al tocar «Apariencia»: Sistema → Claro → Oscuro → Sistema. */
export function nextThemeMode(mode: ThemeMode): ThemeMode {
  const i = THEME_MODES.indexOf(mode);
  return THEME_MODES[(i + 1) % THEME_MODES.length]!;
}
