import { useCallback, useSyncExternalStore } from 'react';

const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

/**
 * Si la consulta de medios coincide ahora (`'(min-width: 64rem)'`), y se actualiza al cambiar el tamaño de la
 * pantalla. Sin `matchMedia` (jsdom, navegadores viejos) no coincide.
 *
 * Para lo que el CSS no puede resolver solo: dibujar un control en un lugar u otro según el ancho sin duplicarlo en
 * el DOM (dos botones «Guardar», uno oculto, confundirían al lector de pantalla y a las pruebas).
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!hasMatchMedia()) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener?.('change', onChange);
      return () => list.removeEventListener?.('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => hasMatchMedia() && window.matchMedia(query).matches,
    () => false,
  );
}
