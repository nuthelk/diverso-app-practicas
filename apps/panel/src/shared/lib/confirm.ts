import { createStore, useStore } from './store';

/** Confirmación global: `await confirmar({...})` pregunta antes de una acción que no se deshace y responde true/false. La dibuja `DialogoConfirmar`. */
export interface Question {
  title: string;
  message?: string;
  /** Texto del botón que sigue adelante (por defecto «Confirmar»). */
  confirmLabel?: string;
  /** Texto del botón que desiste (por defecto «Cancelar»). */
  cancelLabel?: string;
  /** La acción destruye algo: el botón es urgente y el foco empieza en «Cancelar». */
  danger?: boolean;
}

export const pending = createStore<{ question: Question | null }>({ question: null });

let pendingAnswer: ((accepted: boolean) => void) | null = null;

export function confirm(question: Question): Promise<boolean> {
  pendingAnswer?.(false); // otra pregunta sin responder: se da por cancelada
  return new Promise((resolve) => {
    pendingAnswer = resolve;
    pending.set({ question });
  });
}

export function answer(accepted: boolean): void {
  const resolve = pendingAnswer;
  pendingAnswer = null;
  pending.set({ question: null });
  resolve?.(accepted);
}

/** La pregunta en pantalla (o null), para dibujarla. */
export function usePending() {
  return useStore(pending);
}
