import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useMediaQuery } from '@/shared/lib/useMediaQuery';

/** Un `matchMedia` falso que el test puede cambiar (como al girar el teléfono o achicar la ventana). */
function fakeMatchMedia(initial: boolean) {
  const listeners = new Set<() => void>();
  const state = { matches: initial };
  const queries: string[] = [];
  vi.stubGlobal('matchMedia', (media: string) => {
    queries.push(media);
    return {
      get matches() {
        return state.matches;
      },
      media,
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    };
  });
  return {
    queries,
    listeners,
    change(matches: boolean) {
      state.matches = matches;
      listeners.forEach((l) => l());
    },
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('useMediaQuery', () => {
  it('dice si la consulta coincide ahora', () => {
    const media = fakeMatchMedia(true);
    const { result } = renderHook(() => useMediaQuery('(min-width: 64rem)'));
    expect(result.current).toBe(true);
    expect(media.queries).toContain('(min-width: 64rem)');
  });

  it('se actualiza cuando la pantalla cambia y deja de escuchar al desmontarse', () => {
    const media = fakeMatchMedia(false);
    const { result, unmount } = renderHook(() => useMediaQuery('(min-width: 64rem)'));
    expect(result.current).toBe(false);
    act(() => media.change(true));
    expect(result.current).toBe(true);
    unmount();
    expect(media.listeners.size).toBe(0);
  });

  it('sin matchMedia (pruebas, navegadores viejos) no coincide', () => {
    vi.stubGlobal('matchMedia', undefined);
    const { result } = renderHook(() => useMediaQuery('(min-width: 64rem)'));
    expect(result.current).toBe(false);
  });
});
