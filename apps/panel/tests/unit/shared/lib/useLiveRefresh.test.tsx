import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { REFRESH_MIN_INTERVAL_MS, refreshAll, useLiveRefresh } from '@/shared/lib/useLiveRefresh';

/** jsdom no cambia `visibilityState` solo: se fija en el documento y se borra al terminar. */
function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
}
const focusWindow = () => window.dispatchEvent(new Event('focus'));
const showTab = () => {
  setVisibility('visible');
  document.dispatchEvent(new Event('visibilitychange'));
};
const resolved = () => vi.fn(() => Promise.resolve());

/** Una promesa que el test resuelve o rechaza cuando quiere. */
function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete (document as { visibilityState?: unknown }).visibilityState;
});

describe('useLiveRefresh · al volver a la ventana', () => {
  it('pide los datos de nuevo cuando la ventana recupera el foco (de la pantalla del celular al navegador)', () => {
    const refresh = resolved();
    renderHook(() => useLiveRefresh(refresh));
    expect(refresh).not.toHaveBeenCalled();

    focusWindow();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('y cuando la pestaña vuelve a estar a la vista', () => {
    const refresh = resolved();
    renderHook(() => useLiveRefresh(refresh));
    showTab();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('no pide nada mientras la pestaña queda oculta', () => {
    const refresh = resolved();
    renderHook(() => useLiveRefresh(refresh));
    setVisibility('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).not.toHaveBeenCalled();
  });

  it('el foco y la visibilidad llegan juntos y cuentan una vez; pasado el intervalo vuelve a pedir', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const refresh = resolved();
    renderHook(() => useLiveRefresh(refresh));

    showTab();
    focusWindow();
    expect(refresh).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + REFRESH_MIN_INTERVAL_MS + 1);
    focusWindow();
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('usa la función más reciente (con el estado de ese momento)', () => {
    const first = resolved();
    const second = resolved();
    const { rerender } = renderHook(({ fn }) => useLiveRefresh(fn), { initialProps: { fn: first } });
    rerender({ fn: second });

    focusWindow();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('si la recarga al volver falla, no rompe nada: la pantalla sigue con lo que tenía', async () => {
    const refresh = vi.fn(() => Promise.reject(new Error('sin red')));
    renderHook(() => useLiveRefresh(refresh));
    await act(async () => {
      focusWindow();
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('al desmontarse deja de escuchar', () => {
    const refresh = resolved();
    const { unmount } = renderHook(() => useLiveRefresh(refresh));
    unmount();
    focusWindow();
    showTab();
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('refreshAll · «Actualizar datos»', () => {
  it('sin pantallas que recargar termina enseguida y sin fallas', async () => {
    await expect(refreshAll()).resolves.toEqual({ total: 0, failed: 0 });
  });

  it('recarga cada pantalla montada y espera a que todas terminen', async () => {
    const overview = deferred();
    const shell = deferred();
    const first = vi.fn(() => overview.promise);
    const second = vi.fn(() => shell.promise);
    renderHook(() => useLiveRefresh(first));
    renderHook(() => useLiveRefresh(second));

    let done = false;
    const run = refreshAll().then((r) => {
      done = true;
      return r;
    });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    overview.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(done).toBe(false);

    shell.resolve();
    await expect(run).resolves.toEqual({ total: 2, failed: 0 });
    expect(done).toBe(true);
  });

  it('cuenta las recargas que fallaron (también la que se cae antes de devolver la promesa)', async () => {
    renderHook(() => useLiveRefresh(() => Promise.resolve()));
    renderHook(() => useLiveRefresh(() => Promise.reject(new Error('sin red'))));
    renderHook(() =>
      useLiveRefresh(() => {
        throw new Error('roto');
      }),
    );
    await expect(refreshAll()).resolves.toEqual({ total: 3, failed: 2 });
  });

  it('una pantalla desmontada deja de recargarse', async () => {
    const kept = resolved();
    const gone = resolved();
    renderHook(() => useLiveRefresh(kept));
    const { unmount } = renderHook(() => useLiveRefresh(gone));
    unmount();

    await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    expect(kept).toHaveBeenCalledTimes(1);
    expect(gone).not.toHaveBeenCalled();
  });

  it('usa la función más reciente de cada pantalla', async () => {
    const first = resolved();
    const second = resolved();
    const { rerender } = renderHook(({ fn }) => useLiveRefresh(fn), { initialProps: { fn: first } });
    rerender({ fn: second });

    await refreshAll();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('a mano no hay intervalo mínimo, ni siquiera justo después de volver a la ventana', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const refresh = resolved();
    renderHook(() => useLiveRefresh(refresh));

    focusWindow();
    await refreshAll();
    await refreshAll();
    expect(refresh).toHaveBeenCalledTimes(3);

    // …y recargar a mano no cambia el intervalo del foco: al volver enseguida no se repite.
    focusWindow();
    expect(refresh).toHaveBeenCalledTimes(3);
  });
});
