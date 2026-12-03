import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/** `focus` y `visibilitychange` suelen llegar juntos al volver a la pestaña: dentro de este margen cuentan una vez. */
export const REFRESH_MIN_INTERVAL_MS = 2000;

/**
 * Vuelve a pedir los datos de una pantalla sin marcadores de carga. La promesa se rechaza si no se pudieron traer: la
 * pantalla sigue mostrando lo que tenía y quien la llamó (el botón «Actualizar datos») sabe que falló.
 */
export type Refresher = () => Promise<unknown>;

/** Cuántas pantallas se recargaron con `refreshAll` y cuántas fallaron. */
export interface RefreshOutcome {
  total: number;
  failed: number;
}

/** Las pantallas montadas: cada una deja aquí la referencia a su recarga más reciente. */
const refreshers = new Set<RefObject<Refresher>>();

/** Corre una recarga; si se cae antes de devolver la promesa, cuenta como un rechazo. */
function run(refresh: Refresher): Promise<unknown> {
  try {
    return Promise.resolve(refresh());
  } catch (e) {
    return Promise.reject(e);
  }
}

/**
 * Recarga en silencio todas las pantallas montadas (lo que hace el botón «Actualizar datos» de la barra superior) y
 * espera a que terminen todas. No tiene intervalo mínimo: quien la llama decide no repetirla mientras corre.
 */
export async function refreshAll(): Promise<RefreshOutcome> {
  const results = await Promise.allSettled([...refreshers].map((r) => run(r.current)));
  return { total: results.length, failed: results.filter((r) => r.status === 'rejected').length };
}

/**
 * Mantiene al día los datos de la pantalla: [refresh] se llama cuando la ventana recupera el foco o la pestaña vuelve
 * a estar a la vista, y cuando se pide «Actualizar datos» (`refreshAll`). Las pantallas del panel cargan al montarse;
 * sin esto, una venta hecha en la app mientras la agencia tenía el panel abierto no aparecía hasta apretar F5 (en
 * «Fechas y cupos» ni siquiera se ofrecía «Cancelar salida»).
 * [refresh] debe ser silencioso (sin marcadores de carga) y devolver su promesa; si falla, la pantalla sigue con lo que
 * tenía. Se llama siempre la versión más reciente, con el estado de ese momento.
 */
export function useLiveRefresh(refresh: Refresher): void {
  const latest = useRef(refresh);
  // En el mismo commit (no en un efecto pasivo, que puede correr después): un foco o un clic que llega apenas se dibujó
  // la pantalla ya ve el estado nuevo, no el de la carga anterior.
  useLayoutEffect(() => {
    latest.current = refresh;
  });

  useEffect(() => {
    refreshers.add(latest);
    let last = -Infinity;
    const onReturn = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - last < REFRESH_MIN_INTERVAL_MS) return;
      last = now;
      // Al volver a la ventana nadie espera el resultado: si falla, simplemente se siguen viendo los datos de antes.
      run(latest.current).catch(() => {});
    };
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      refreshers.delete(latest);
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, []);
}
