/** «Tus planes»: una fila por plan con su precio, su próxima salida, los viajeros del período y su calificación. */

import { hasDeparted, isCancelled, type Plan } from '@/features/plans/model/plan';
import { activeDepartures, type Departure } from './departures';

export interface NextDeparture {
  date: string;
  booked: number;
  total: number;
  free: number;
}

export interface PlanRow {
  id: string;
  title: string;
  /** El destino. */
  place: string;
  duration: string;
  price: number;
  /** La primera foto del plan (su ruta en el almacenamiento); null si no tiene. */
  photo: string | null;
  published: boolean;
  /** La primera salida que aún no parte y no está cancelada, aunque esté llena; null si no hay. */
  next: NextDeparture | null;
  /** Personas reservadas en las salidas del período (sin las canceladas). */
  travelers: number;
  /** null: el plan aún no tiene reseñas. */
  rating: { average: number; count: number } | null;
}

function nextDeparture(plan: Plan, now: Date): NextDeparture | null {
  const next = plan.plan_dates
    .filter((d) => !isCancelled(d) && !hasDeparted(plan, d, now))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  if (!next) return null;
  const total = Math.max(next.cupo_total, 0);
  const booked = Math.min(Math.max(total - next.cupo_disponible, 0), total);
  return { date: next.fecha, booked, total, free: total - booked };
}

/** Todos los planes de la agencia, también los borradores: el que más viajeros tiene en el período primero y, si empatan, por título. */
export function yourPlans(plans: Plan[], inPeriod: Departure[], now = new Date()): PlanRow[] {
  const travelers = new Map<string, number>();
  for (const s of activeDepartures(inPeriod)) travelers.set(s.planId, (travelers.get(s.planId) ?? 0) + s.booked);
  return plans
    .map(
      (p): PlanRow => ({
        id: p.id,
        title: p.titulo,
        place: p.destino,
        duration: p.duracion_texto,
        price: p.precio_cop,
        photo: p.fotos[0] ?? null,
        published: p.estado === 'publicado',
        next: nextDeparture(p, now),
        travelers: travelers.get(p.id) ?? 0,
        rating: p.reviews_count > 0 ? { average: p.rating_promedio, count: p.reviews_count } : null,
      }),
    )
    .sort((a, b) => b.travelers - a.travelers || a.title.localeCompare(b.title));
}
