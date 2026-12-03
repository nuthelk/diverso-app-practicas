import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { REFRESH_MIN_INTERVAL_MS, useRefreshOnFocus } from '@/shared/lib/useRefreshOnFocus';

/** jsdom no cambia `visibilityState` solo: se fija en el documento y se borra al terminar. */
function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
}
const focusWindow = () => window.dispatchEvent(new Event('focus'));
const showTab = () => {
  setVisibility('visible');
  document.dispatchEvent(new Event('visibilitychange'));
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete (document as { visibilityState?: unknown }).visibilityState;
});

describe('useRefreshOnFocus', () => {
  it('pide los datos de nuevo cuando la ventana recupera el foco (de la pantalla del celular al navegador)', () => {
    const refresh = vi.fn();
    renderHook(() => useRefreshOnFocus(refresh));
    expect(refresh).not.toHaveBeenCalled();

    focusWindow();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('y cuando la pestaña vuelve a estar a la vista', () => {
    const refresh = vi.fn();
    renderHook(() => useRefreshOnFocus(refresh));
    showTab();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('no pide nada mientras la pestaña queda oculta', () => {
    const refresh = vi.fn();
    renderHook(() => useRefreshOnFocus(refresh));
    setVisibility('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).not.toHaveBeenCalled();
  });

  it('el foco y la visibilidad llegan juntos y cuentan una vez; pasado el intervalo vuelve a pedir', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const refresh = vi.fn();
    renderHook(() => useRefreshOnFocus(refresh));

    showTab();
    focusWindow();
    expect(refresh).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + REFRESH_MIN_INTERVAL_MS + 1);
    focusWindow();
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('usa la función más reciente (con el estado de ese momento)', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ fn }) => useRefreshOnFocus(fn), { initialProps: { fn: first } });
    rerender({ fn: second });

    focusWindow();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('al desmontarse deja de escuchar', () => {
    const refresh = vi.fn();
    const { unmount } = renderHook(() => useRefreshOnFocus(refresh));
    unmount();
    focusWindow();
    showTab();
    expect(refresh).not.toHaveBeenCalled();
  });
});
