import { useSyncExternalStore } from 'react';

/**
 * Estado global mínimo, sin librerías: un valor, quién lo escucha y cómo cambiarlo.
 * Lo usan auth, toast, confirmar, tema y cambios de agencia:
 * el valor vive fuera de React y los componentes se suscriben con `useStore` (por dentro, `useSyncExternalStore`).
 *
 * El valor es inmutable: `set` crea un objeto nuevo, así React sabe que cambió comparando referencias.
 */
export interface Store<T extends object> {
  /** El valor actual (para leerlo fuera de React: en funciones del modelo o en tests). */
  get(): T;
  /** Cambia el valor: un objeto parcial se mezcla con el actual; una función recibe el anterior y devuelve el nuevo. */
  set(change: Partial<T> | ((previous: T) => T)): void;
  /** Avisa a `listener` en cada cambio; devuelve cómo dejar de escuchar. */
  subscribe(listener: () => void): () => void;
}

export function createStore<T extends object>(initial: T): Store<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(change) {
      value = typeof change === 'function' ? change(value) : { ...value, ...change };
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Lee un store desde un componente y lo vuelve a dibujar cuando cambia. */
export function useStore<T extends object>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
