import { useEffect, useRef } from 'react';

/** `focus` y `visibilitychange` suelen llegar juntos al volver a la pestaña: dentro de este margen cuentan una vez. */
export const REFRESH_MIN_INTERVAL_MS = 2000;

/**
 * Vuelve a pedir los datos de la pantalla cuando la ventana recupera el foco o la pestaña vuelve a estar a la vista.
 * Las pantallas del panel cargan al montarse; sin esto, una venta hecha en la app mientras la agencia tenía el panel
 * abierto no aparecía hasta apretar F5 (en «Fechas y cupos» ni siquiera se ofrecía «Cancelar salida»). [refresh]
 * debe ser silencioso (sin marcadores de carga): se llama siempre la versión más reciente, con el estado de ese momento.
 */
export function useRefreshOnFocus(refresh: () => void): void {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });

  useEffect(() => {
    let last = -Infinity;
    const onReturn = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - last < REFRESH_MIN_INTERVAL_MS) return;
      last = now;
      latest.current();
    };
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, []);
}
