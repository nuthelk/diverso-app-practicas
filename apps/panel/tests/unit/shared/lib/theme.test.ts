import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import html from '../../../../index.html?raw';
import { THEME_STORAGE_KEY, chooseTheme, initTheme, readPreference, theme } from '@/shared/lib/theme';

/** `prefers-color-scheme` falso: `change()` dispara el evento `change` como lo haría el sistema operativo. */
function mockSystem(dark: boolean) {
  const listeners = new Set<() => void>();
  const mq = {
    matches: dark,
    media: '(prefers-color-scheme: dark)',
    addEventListener: (_: string, f: () => void) => listeners.add(f),
    removeEventListener: (_: string, f: () => void) => listeners.delete(f),
  };
  vi.stubGlobal('matchMedia', () => mq);
  return {
    listeners,
    change(next: boolean) {
      mq.matches = next;
      listeners.forEach((f) => f());
    },
  };
}

const isDark = () => document.documentElement.classList.contains('dark');

/** Hace fallar el almacenamiento como en un navegador con las cookies bloqueadas. */
function breakStorage() {
  const broken = () => {
    throw new Error('bloqueado');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(broken);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(broken);
}

let stop: (() => void) | undefined;
beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
});
afterEach(() => {
  stop?.();
  stop = undefined;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.className = '';
});

describe('leerPreferencia', () => {
  it.each([
    ['system', 'system'],
    ['light', 'light'],
    ['dark', 'dark'],
    ['sistema', 'system'], // valores de la versión anterior del panel
    ['claro', 'light'],
    ['oscuro', 'dark'],
    [null, 'system'],
    ['morado', 'system'],
  ] as const)('«%s» es la preferencia «%s»', (stored, expected) => {
    expect(readPreference(stored)).toBe(expected);
  });
});

describe('modelo del tema', () => {
  it('sin nada guardado sigue al sistema: oscuro si el sistema es oscuro', () => {
    mockSystem(true);
    stop = initTheme();
    expect(theme.get().preference).toBe('system');
    expect(theme.get().dark).toBe(true);
    expect(isDark()).toBe(true);
  });

  it('sin nada guardado y con sistema claro, la página queda en claro', () => {
    mockSystem(false);
    stop = initTheme();
    expect(theme.get().dark).toBe(false);
    expect(isDark()).toBe(false);
  });

  it('«claro» y «oscuro» ganan al sistema y se guardan en diverso-panel-theme', () => {
    mockSystem(true);
    stop = initTheme();
    chooseTheme('light');
    expect(isDark()).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(THEME_STORAGE_KEY).toBe('diverso-panel-theme');
    chooseTheme('dark');
    expect(isDark()).toBe(true);
    expect(theme.get().preference).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    chooseTheme('system');
    expect(isDark()).toBe(true); // el sistema es oscuro
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
  });

  it('lee lo guardado al iniciar, también los valores viejos «dark» y «light»', () => {
    mockSystem(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    stop = initTheme();
    expect(theme.get().preference).toBe('dark');
    expect(isDark()).toBe(true);
    stop();
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    mockSystem(true);
    stop = initTheme();
    expect(theme.get().preference).toBe('light');
    expect(isDark()).toBe(false);
  });

  it('lee los valores viejos en español («oscuro», «claro», «sistema») y los guarda migrados al valor nuevo', () => {
    mockSystem(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'oscuro');
    stop = initTheme();
    expect(theme.get().preference).toBe('dark');
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    stop();
    localStorage.setItem(THEME_STORAGE_KEY, 'claro');
    mockSystem(true);
    stop = initTheme();
    expect(theme.get().preference).toBe('light');
    expect(isDark()).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    stop();
    localStorage.setItem(THEME_STORAGE_KEY, 'sistema');
    stop = initTheme();
    expect(theme.get().preference).toBe('system');
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
  });

  it('un valor desconocido guardado no se reescribe', () => {
    mockSystem(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'morado');
    stop = initTheme();
    expect(theme.get().preference).toBe('system');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('morado');
  });

  it('con «sistema» sigue el cambio del sistema en vivo; con una elección fija lo ignora', () => {
    const os = mockSystem(false);
    stop = initTheme();
    expect(isDark()).toBe(false);
    os.change(true);
    expect(isDark()).toBe(true);
    expect(theme.get().dark).toBe(true);
    os.change(false);
    expect(isDark()).toBe(false);
    chooseTheme('light');
    os.change(true);
    expect(isDark()).toBe(false);
    chooseTheme('system');
    expect(isDark()).toBe(true); // vuelve a seguir al sistema ya oscuro
  });

  it('detener quita el oyente del sistema', () => {
    const os = mockSystem(false);
    stop = initTheme();
    expect(os.listeners.size).toBe(1);
    stop();
    stop = undefined;
    expect(os.listeners.size).toBe(0);
  });

  it('si el almacenamiento no está disponible no falla: sigue al sistema y la elección dura la sesión', () => {
    mockSystem(true);
    breakStorage();
    expect(() => (stop = initTheme())).not.toThrow();
    expect(theme.get().preference).toBe('system');
    expect(isDark()).toBe(true);
    expect(() => chooseTheme('light')).not.toThrow();
    expect(isDark()).toBe(false);
    expect(theme.get().preference).toBe('light');
  });

  it('sin matchMedia (pruebas, navegadores viejos) «sistema» queda en claro', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(() => (stop = initTheme())).not.toThrow();
    expect(isDark()).toBe(false);
  });
});

/**
 * El script de `index.html` decide el tema antes del primer render para que no haya destello: se ejecuta tal cual
 * contra el documento de jsdom (no hay una copia de la regla que probar).
 */
describe('script inicial de index.html', () => {
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1];
  const openPage = (stored: string | null) => {
    document.documentElement.className = /<html[^>]*class="([^"]*)"/.exec(html)?.[1] ?? '';
    localStorage.clear();
    if (stored !== null) localStorage.setItem(THEME_STORAGE_KEY, stored);
    new Function(script)();
    return isDark();
  };

  it('la plantilla no trae el modo oscuro puesto de fábrica', () => {
    expect(/<html[^>]*class="[^"]*\bdark\b/.test(html)).toBe(false);
  });

  it('sin preferencia guardada sigue al sistema', () => {
    mockSystem(true);
    expect(openPage(null)).toBe(true);
    mockSystem(false);
    expect(openPage(null)).toBe(false);
  });

  it('«sistema» guardado también sigue al sistema', () => {
    mockSystem(true);
    expect(openPage('sistema')).toBe(true);
    mockSystem(false);
    expect(openPage('sistema')).toBe(false);
  });

  it('«system» guardado (el valor nuevo) también sigue al sistema', () => {
    mockSystem(true);
    expect(openPage('system')).toBe(true);
    mockSystem(false);
    expect(openPage('system')).toBe(false);
  });

  it('lo elegido gana al sistema, con los valores nuevos y los viejos', () => {
    mockSystem(true);
    expect(openPage('claro')).toBe(false);
    expect(openPage('light')).toBe(false);
    mockSystem(false);
    expect(openPage('oscuro')).toBe(true);
    expect(openPage('dark')).toBe(true);
  });

  it('un valor desconocido se trata como sin preferencia', () => {
    mockSystem(true);
    expect(openPage('morado')).toBe(true);
  });

  it('si el almacenamiento falla no lanza y sigue al sistema', () => {
    mockSystem(true);
    breakStorage();
    document.documentElement.className = '';
    expect(() => new Function(script)()).not.toThrow();
    expect(isDark()).toBe(true);
  });

  it('sin matchMedia no lanza y abre en claro', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(openPage(null)).toBe(false);
  });
});
