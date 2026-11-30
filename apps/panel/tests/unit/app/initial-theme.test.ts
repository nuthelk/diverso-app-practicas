import { afterEach, describe, expect, it, vi } from 'vitest';
import html from '../../../index.html?raw';

/**
 * El tema se decide en el script de `index.html`, antes del primer render (así no hay destello).
 * Se ejecuta ese mismo script contra el documento de jsdom: no hay una copia de la regla que probar.
 */
const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1];
const THEME_KEY = 'diverso-panel-theme';

function openPanel(stored: string | null): boolean {
  document.documentElement.className = /<html[^>]*class="([^"]*)"/.exec(html)?.[1] ?? '';
  localStorage.clear();
  if (stored !== null) localStorage.setItem(THEME_KEY, stored);
  new Function(script)();
  return document.documentElement.classList.contains('dark');
}

/** El sistema operativo pide oscuro o claro (jsdom no trae matchMedia). */
function mockSystem(dark: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: dark && query.includes('dark') }));
}

afterEach(() => {
  document.documentElement.className = '';
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('tema inicial (index.html)', () => {
  it('sin preferencia guardada sigue al sistema operativo', () => {
    mockSystem(true);
    expect(openPanel(null)).toBe(true);
    mockSystem(false);
    expect(openPanel(null)).toBe(false);
  });

  it('«sistema» guardado también sigue al sistema operativo', () => {
    mockSystem(true);
    expect(openPanel('sistema')).toBe(true);
  });

  it('lo que la persona eligió gana sobre el sistema: oscuro/claro y los viejos dark/light', () => {
    mockSystem(false);
    expect(openPanel('oscuro')).toBe(true);
    expect(openPanel('dark')).toBe(true);
    mockSystem(true);
    expect(openPanel('claro')).toBe(false);
    expect(openPanel('light')).toBe(false);
  });

  it('«system» guardado (el valor nuevo) sigue al sistema operativo', () => {
    mockSystem(true);
    expect(openPanel('system')).toBe(true);
    mockSystem(false);
    expect(openPanel('system')).toBe(false);
  });

  it('sin matchMedia y sin preferencia abre en claro', () => {
    expect(openPanel(null)).toBe(false);
  });

  it('si el almacenamiento no está disponible no falla y sigue al sistema', () => {
    mockSystem(true);
    const original = Object.getOwnPropertyDescriptor(Storage.prototype, 'getItem')!;
    Object.defineProperty(Storage.prototype, 'getItem', {
      configurable: true,
      value: () => {
        throw new Error('bloqueado');
      },
    });
    try {
      expect(openPanel(null)).toBe(true);
    } finally {
      Object.defineProperty(Storage.prototype, 'getItem', original);
    }
  });

  it('la plantilla no trae el modo oscuro puesto de fábrica', () => {
    expect(/<html[^>]*class="[^"]*\bdark\b/.test(html)).toBe(false);
  });
});
