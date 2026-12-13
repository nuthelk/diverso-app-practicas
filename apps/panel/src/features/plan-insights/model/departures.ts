/** Las salidas de un plan para su página: las próximas y las que ya salieron con sus cupos y sus viajeros, y la ocupación de las pasadas. */

import { hasDeparted, isCancelled, type Plan, type PlanDate } from '@/features/plans/model/plan';
import { dateSchedule, reservedSeats } from '@/features/plans/model/plan-dates';
import { shortTime } from '@/features/plans/model/policy';
import { totalOccupancy, type Occupancy } from '@/features/statistics/model/occupancy';
import type { DateRange } from '@/features/statistics/model/period';
import { isPaid, type PlanBuyer } from './buyers';

export interface Departure {
  date: PlanDate;
  /** Cupos tomados (total − disponibles): pagados y por pagar. */
  reserved: number;
  /** Personas de reservas pagadas. */
  paidSeats: number;
  /** Personas de reservas por pagar. */
  pendingSeats: number;
  free: number;
  /** Quiénes van (o fueron): las reservas vivas de esa fecha, las pagadas primero (la cancelada no va). */
  buyers: PlanBuyer[];
}

/** Una fecha con sus cupos y sus reservas vivas, las pagadas primero. */
function departureOf(date: PlanDate, buyers: PlanBuyer[]): Departure {
  const going = buyers.filter((b) => b.planDateId === date.id && b.status !== 'cancelada');
  const paid = going.filter(isPaid);
  const pending = going.filter((b) => !isPaid(b));
  return {
    date,
    reserved: reservedSeats(date),
    paidSeats: paid.reduce((total, b) => total + b.pax, 0),
    pendingSeats: pending.reduce((total, b) => total + b.pax, 0),
    free: Math.max(0, date.cupo_disponible),
    buyers: [...paid, ...pending],
  };
}

/** Las salidas que no han partido ni están canceladas (también las llenas), de la más cercana a la más lejana. */
export function upcomingDepartures(plan: Plan, buyers: PlanBuyer[], now = new Date()): Departure[] {
  return dateSchedule(plan, now)
    .upcoming.filter((date) => !isCancelled(date))
    .map((date) => departureOf(date, buyers));
}

/** Las salidas que ya partieron y no se cancelaron, de la más reciente a la más vieja, con quiénes fueron. */
export function pastDepartures(plan: Plan, buyers: PlanBuyer[], now = new Date()): Departure[] {
  return dateSchedule(plan, now)
    .past.filter((date) => !isCancelled(date))
    .map((date) => departureOf(date, buyers));
}

/** Sin rango («Desde el inicio»): cualquier día. */
const EVER: DateRange = { from: '0000-01-01', to: '9999-12-31' };

/** La ocupación de las salidas que ya partieron y no se cancelaron, con día dentro del período. */
export function pastOccupancy(plan: Plan, range: DateRange | null, now = new Date()): Occupancy {
  const departed = { ...plan, plan_dates: plan.plan_dates.filter((d) => hasDeparted(plan, d, now)) };
  return totalOccupancy([departed], range ?? EVER);
}

const timeFmt = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' });

/** La hora de salida como se lee: «9:00 a. m.» (la hora de Postgres es «09:00:00»). */
export function departureTimeText(departureTime: string): string {
  const [hours, minutes] = shortTime(departureTime).split(':').map(Number);
  return timeFmt.format(new Date(Date.UTC(2000, 0, 1, hours, minutes)));
}
