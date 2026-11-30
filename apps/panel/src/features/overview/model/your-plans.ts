/** «Tus planes»: cuántos viajeros y qué ocupación tiene cada plan en las salidas del período. */

import { activeDepartures, type Departure } from './departures';

export interface PlanSales {
  id: string;
  title: string;
  /** Viajeros: personas reservadas en las salidas del período. */
  pax: number;
  departures: number;
  /** Cupos de esas salidas. */
  spots: number;
  /** 0–100, de los cupos de esas salidas. */
  occupancy: number;
  /** 0–100, para la barra: relativo al plan con más viajeros. */
  width: number;
}

/** Por plan con salidas en el período (sin las canceladas): el que más viajeros tiene primero y, si empatan, por título. */
export function yourPlans(departures: Departure[]): PlanSales[] {
  const byPlan = new Map<string, { id: string; title: string; pax: number; departures: number; spots: number }>();
  for (const s of activeDepartures(departures)) {
    const p = byPlan.get(s.planId) ?? { id: s.planId, title: s.title, pax: 0, departures: 0, spots: 0 };
    byPlan.set(s.planId, { ...p, pax: p.pax + s.booked, departures: p.departures + 1, spots: p.spots + s.total });
  }
  const plans = [...byPlan.values()].sort((a, b) => b.pax - a.pax || a.title.localeCompare(b.title));
  const max = plans[0]?.pax ?? 0;
  return plans.map((p) => ({
    ...p,
    occupancy: p.spots > 0 ? Math.round((p.pax / p.spots) * 100) : 0,
    width: max > 0 ? Math.round((p.pax / max) * 100) : 0,
  }));
}
