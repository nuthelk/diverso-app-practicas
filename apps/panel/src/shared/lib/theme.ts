import { createStore, useStore } from './store';

/**
 * Tema del panel: la preferencia (Sistema, Claro u Oscuro) y la clase `dark` de <html>.
 * El script de `index.html` aplica lo mismo antes del primer render; aquí se mantiene en vivo.
 */
export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'diverso-panel-theme';

/** `preference` es lo que eligió la persona; `dark` es lo que se está mostrando. */
export const theme = createStore<{ preference: ThemePreference; dark: boolean }>({ preference: 'system', dark: false });

/** Los valores que guardaba la versión anterior del panel (en español) y su equivalente actual. */
const LEGACY_PREFERENCES: Record<string, ThemePreference> = { sistema: 'system', claro: 'light', oscuro: 'dark' };

/** Un valor guardado → su preferencia; lo desconocido es «system». Los valores viejos (`sistema`/`claro`/`oscuro`) se respetan. */
export function readPreference(stored: string | null): ThemePreference {
  if (stored === 'system' || stored === 'light' || stored === 'dark') return stored;
  if (stored !== null && Object.hasOwn(LEGACY_PREFERENCES, stored)) return LEGACY_PREFERENCES[stored];
  return 'system';
}

const systemQuery = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

function applyTheme(): void {
  const { preference } = theme.get();
  const dark = preference === 'dark' || (preference === 'system' && !!systemQuery()?.matches);
  theme.set({ dark });
  document.documentElement.classList.toggle('dark', dark);
}

/**
 * Lee lo guardado (y migra un valor viejo al nuevo), lo aplica y sigue los cambios del sistema mientras la preferencia
 * sea «system». Devuelve cómo dejar de seguirlos.
 */
export function initTheme(): () => void {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored !== null && Object.hasOwn(LEGACY_PREFERENCES, stored)) {
      localStorage.setItem(THEME_STORAGE_KEY, LEGACY_PREFERENCES[stored]);
    }
  } catch {
    /* almacenamiento no disponible: se sigue al sistema */
  }
  theme.set({ preference: readPreference(stored) });
  applyTheme();

  const query = systemQuery();
  const onSystemChange = () => {
    if (theme.get().preference === 'system') applyTheme();
  };
  query?.addEventListener('change', onSystemChange);
  return () => query?.removeEventListener('change', onSystemChange);
}

export function chooseTheme(preference: ThemePreference): void {
  theme.set({ preference });
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    /* almacenamiento no disponible: la elección solo dura esta sesión */
  }
  applyTheme();
}

/** La preferencia y si se ve oscuro, para dibujar el selector de tema. */
export function useTheme() {
  return useStore(theme);
}
