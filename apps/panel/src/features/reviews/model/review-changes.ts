import { createStore, useStore } from '@/shared/lib/store';

/**
 * Señal de «una reseña cambió» (se publicó o editó una respuesta): el riel vuelve a contar las que faltan por responder
 * y la página, su calificación general. No guarda las reseñas: cada quien las lee de la API.
 */
export const reviewChanges = createStore({ version: 0 });

export function notifyReviewChange(): void {
  reviewChanges.set((prev) => ({ version: prev.version + 1 }));
}

/** La versión actual de la señal: úsala como dependencia del efecto que vuelve a leer. */
export function useReviewChanges() {
  return useStore(reviewChanges);
}
