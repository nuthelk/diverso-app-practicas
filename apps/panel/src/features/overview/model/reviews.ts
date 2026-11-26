/** Reseñas recientes de los viajeros, listas para pintar. */

import { fechaBogota } from '@/features/planes/model/plan';
import { plural } from '@/shared/lib/format';
import { toDate } from './dates';
import type { RecentReview } from './attendees';

/** «hoy», «ayer», «hace 3 días», «hace 2 semanas», «hace 2 meses» o «hace 1 año», contando días de Bogotá. */
export function timeAgo(iso: string, today = new Date()): string {
  const days = Math.round((toDate(fechaBogota(today)).getTime() - toDate(fechaBogota(new Date(iso))).getTime()) / 86_400_000);
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  if (days <= 7) return `hace ${days} días`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return `hace ${weeks} ${plural(weeks, 'semana', 'semanas')}`;
  }
  if (days < 365) {
    const months = Math.floor(days / 30);
    return `hace ${months} ${plural(months, 'mes', 'meses')}`;
  }
  const years = Math.floor(days / 365);
  return `hace ${years} ${plural(years, 'año', 'años')}`;
}

/** Estrellas llenas (de 5) de una calificación. */
export const filledStars = (rating: number) => Math.min(Math.max(Math.round(rating), 0), 5);

export interface DisplayedReview {
  /** Solo la lista completa de reseñas lo trae (llave de la lista); la del Resumen no lo necesita. */
  id?: string;
  stars: number;
  /** null si el viajero solo puso estrellas. */
  text: string | null;
  /** «Laura V.». */
  name: string;
  plan: string;
  when: string;
  /** Día en que se escribió (Bogotá, `2026-11-02`): el texto exacto detrás del «hace 3 días». */
  date: string;
}

export function reviewsForDisplay(reviews: (RecentReview & { id?: string })[], today = new Date()): DisplayedReview[] {
  return reviews.map((r) => ({
    id: r.id,
    stars: filledStars(r.calificacion),
    text: r.comentario?.trim() || null,
    name: r.nombre_corto,
    plan: r.plan_titulo,
    when: timeAgo(r.created_at, today),
    date: fechaBogota(new Date(r.created_at)),
  }));
}
