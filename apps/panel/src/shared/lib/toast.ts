import { createStore, useStore } from './store';

/** Toast global mínimo: un solo mensaje a la vez, que se borra solo. Lo dibuja `Toast`. */
export const toast = createStore({ message: '' });
let timer: ReturnType<typeof setTimeout> | undefined;

export function notify(message: string): void {
  toast.set({ message });
  clearTimeout(timer);
  timer = setTimeout(() => toast.set({ message: '' }), 3200);
}

/** El toast actual, para dibujarlo. */
export function useToast() {
  return useStore(toast);
}
