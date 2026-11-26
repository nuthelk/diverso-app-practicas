/** Todas las reseñas de la agencia, de a páginas (función `resenas_agencia`, migración 0018). */

import type { RecentReview } from '@/features/overview/model/attendees';

/** Lo mismo que las reseñas del Resumen, más el id de la reseña para usarlo de llave en la lista. */
export type AgencyReview = RecentReview & { id: string };

/** Cuántas reseñas trae cada página: una página más corta es la última. */
export const PAGE_SIZE = 20;
