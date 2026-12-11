import { createStore, useStore } from './store';

/**
 * El riel lateral del panel: si está extendido (248 px con etiquetas) o contraído (72 px solo con íconos).
 * Se recuerda en el dispositivo; en el celular el riel es un menú deslizable y su estado vive en el marco, no aquí.
 */
export const RAIL_STORAGE_KEY = 'diverso-panel-rail';

export const rail = createStore<{ open: boolean }>({ open: false });

/** Un valor guardado → si el riel estaba extendido; lo desconocido (o nada) es «contraído». */
export function readRailOpen(stored: string | null): boolean {
  return stored === 'open';
}

/** Lee lo guardado y lo aplica. Se llama una vez al arrancar, como `initTheme`. */
export function initRail(): void {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(RAIL_STORAGE_KEY);
  } catch {
    /* almacenamiento no disponible: el riel arranca contraído */
  }
  rail.set({ open: readRailOpen(stored) });
}

export function setRailOpen(open: boolean): void {
  rail.set({ open });
  try {
    localStorage.setItem(RAIL_STORAGE_KEY, open ? 'open' : 'closed');
  } catch {
    /* almacenamiento no disponible: la elección solo dura esta sesión */
  }
}

/** Si el riel está extendido, para dibujarlo. */
export function useRail() {
  return useStore(rail);
}
