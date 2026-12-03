/**
 * Ocupación: cupos tomados sobre cupos ofrecidos en las salidas (`plan_dates`) cuyo día cae en el período, sin las
 * canceladas (ya no ofrecen nada). Tomados = cupo_total − cupo_disponible: lo que retienen las reservas vivas
 * (pagadas o en pago) y las ya realizadas; una cancelación devuelve sus cupos. La media de la agencia pondera por
 * cupos (Σ tomados / Σ ofrecidos), no promedia porcentajes.
 */

import { isCancelled, type Plan, type PlanDate } from '@/features/plans/model/plan';
import { inRange, type DateRange } from './period';

export interface Occupancy {
  taken: number;
  offered: number;
  departures: number;
  /** null: no hubo salidas en el período. */
  rate: number | null;
}

export interface PlanOccupancy extends Occupancy {
  planId: string;
  title: string;
  rate: number;
}

const taken = (d: PlanDate) => Math.max(0, d.cupo_total - d.cupo_disponible);

/** Salidas vigentes del plan con día en el período. */
const departuresIn = (plan: Plan, range: DateRange) => plan.plan_dates.filter((d) => !isCancelled(d) && inRange(d.fecha, range));

function occupancyOf(dates: PlanDate[]): Occupancy {
  const offered = dates.reduce((s, d) => s + d.cupo_total, 0);
  const takenSeats = dates.reduce((s, d) => s + taken(d), 0);
  return { taken: takenSeats, offered, departures: dates.length, rate: offered > 0 ? takenSeats / offered : null };
}

export function totalOccupancy(plans: Plan[], range: DateRange): Occupancy {
  return occupancyOf(plans.flatMap((p) => departuresIn(p, range)));
}

/** La ocupación de cada plan con salidas en el período, de mayor a menor (a igual ocupación, por nombre). */
export function occupancyByPlan(plans: Plan[], range: DateRange): PlanOccupancy[] {
  return plans
    .map((p) => ({ planId: p.id, title: p.titulo, ...occupancyOf(departuresIn(p, range)) }))
    .filter((p): p is PlanOccupancy => p.rate !== null)
    .sort((a, b) => b.rate - a.rate || a.title.localeCompare(b.title, 'es'));
}

/** Las salidas que la agencia canceló con día en el período: plan y día, por fecha. */
export function cancelledDepartures(plans: Plan[], range: DateRange): { planTitle: string; date: string }[] {
  return plans
    .flatMap((p) => p.plan_dates.filter((d) => isCancelled(d) && inRange(d.fecha, range)).map((d) => ({ planTitle: p.titulo, date: d.fecha })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.planTitle.localeCompare(b.planTitle, 'es'));
}
