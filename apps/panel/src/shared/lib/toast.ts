import { createStore, useStore } from './store';

/** Toast global mínimo: un solo mensaje a la vez, que se borra solo. Lo dibuja `Toast`. */
export const toast = createStore({ message: '' });
let timer: ReturnType<typeof setTimeout> | undefined;

/** Cuánto se ve un aviso corto («Plan guardado.»). */
const DEFAULT_DURATION_MS = 3200;

/** Muestra `message`; uno largo (el resultado de cancelar una salida) pide más tiempo para alcanzar a leerlo. */
export function notify(message: string, durationMs = DEFAULT_DURATION_MS): void {
  toast.set({ message });
  clearTimeout(timer);
  timer = setTimeout(() => toast.set({ message: '' }), durationMs);
}

/** El toast actual, para dibujarlo. */
export function useToast() {
  return useStore(toast);
}
