/**
 * «Fechas y cupos» como lista por meses: el estado de cada fecha, qué acción le corresponde, los grupos por mes con
 * sus resúmenes y la generación de varias fechas de una vez (sin repetir las que el plan ya tiene).
 */

import { joinNames, plural, shortDate } from '@/shared/lib/format';
import { hasDeparted, isCancelled, type Plan, type PlanDate } from './plan';

/** Libre (sin reservas), con reservas, llena (0 cupos libres), cancelada o pasada (ya salió: solo lectura). */
export type DateStatus = 'free' | 'booked' | 'full' | 'cancelled' | 'past';

export const DATE_STATUS_LABELS: Record<DateStatus, string> = {
  free: 'Libre',
  booked: 'Con reservas',
  full: 'Llena',
  cancelled: 'Cancelada',
  past: 'Pasada',
};

type SeatsOf = Pick<PlanDate, 'cupo_total' | 'cupo_disponible'>;

/** Personas con reserva en la fecha (cupo total − disponible), nunca negativo. */
export function reservedSeats(planDate: SeatsOf): number {
  return Math.max(0, planDate.cupo_total - planDate.cupo_disponible);
}

/** Qué parte del cupo está reservada, de 0 a 100: el ancho de la barra de ocupación. */
export function reservedPercent(planDate: SeatsOf): number {
  if (planDate.cupo_total <= 0) return 0;
  return Math.min(100, (reservedSeats(planDate) / planDate.cupo_total) * 100);
}

/** El estado de la fecha: la cancelación gana sobre todo; después, si ya salió; después, sus reservas. */
export function dateStatus(
  plan: Pick<Plan, 'hora_salida'>,
  planDate: Pick<PlanDate, 'fecha' | 'cupo_total' | 'cupo_disponible' | 'cancelada_at'>,
  now = new Date(),
): DateStatus {
  if (isCancelled(planDate)) return 'cancelled';
  if (hasDeparted(plan, planDate, now)) return 'past';
  if (reservedSeats(planDate) === 0) return 'free';
  return planDate.cupo_disponible <= 0 ? 'full' : 'booked';
}

/**
 * Se ofrece «Eliminar»: solo una fecha libre (sin reservas, sin cancelar y que no ha salido). Con reservas se cancela
 * (`canCancelDeparture` de `plan.ts`); las dos acciones nunca se ofrecen juntas.
 */
export function canDeleteDate(
  plan: Pick<Plan, 'hora_salida'>,
  planDate: Pick<PlanDate, 'fecha' | 'cupo_total' | 'cupo_disponible' | 'cancelada_at'>,
  now = new Date(),
): boolean {
  return dateStatus(plan, planDate, now) === 'free';
}

const weekdayFmt = new Intl.DateTimeFormat('es-CO', { weekday: 'short' });
const monthFmt = new Intl.DateTimeFormat('es-CO', { month: 'long' });

/** Mediodía del día: el formateo no cambia de día por la zona horaria del navegador. */
const noon = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`);

/** La ficha de la fecha en la lista: «mar» y «8». */
export function dateTile(iso: string): { weekday: string; day: string } {
  return { weekday: weekdayFmt.format(noon(iso)).replace(/\./g, ''), day: String(Number(iso.slice(8, 10))) };
}

/** Las próximas (de la más cercana a la más lejana) y las que ya salieron (de la más reciente a la más vieja). */
export function dateSchedule(plan: Plan, now = new Date()): { upcoming: PlanDate[]; past: PlanDate[] } {
  const upcoming: PlanDate[] = [];
  const past: PlanDate[] = [];
  for (const d of plan.plan_dates) (hasDeparted(plan, d, now) ? past : upcoming).push(d);
  upcoming.sort((a, b) => a.fecha.localeCompare(b.fecha));
  past.sort((a, b) => b.fecha.localeCompare(a.fecha));
  return { upcoming, past };
}

export interface MonthGroup {
  /** yyyy-mm */
  key: string;
  /** «Diciembre 2026» */
  label: string;
  dates: PlanDate[];
}

/** Agrupa por mes respetando el orden en que llegan las fechas. */
export function groupByMonth(dates: PlanDate[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const d of dates) {
    const key = d.fecha.slice(0, 7);
    const last = groups.at(-1);
    if (last?.key === key) {
      last.dates.push(d);
    } else {
      const month = monthFmt.format(noon(`${key}-01`));
      groups.push({ key, label: `${month.charAt(0).toUpperCase()}${month.slice(1)} ${key.slice(0, 4)}`, dates: [d] });
    }
  }
  return groups;
}

const freeSeats = (dates: PlanDate[]) =>
  dates.filter((d) => !isCancelled(d)).reduce((sum, d) => sum + Math.max(0, d.cupo_disponible), 0);

const seatsText = (n: number) => `${n} ${plural(n, 'cupo libre', 'cupos libres')}`;

/** «3 salidas · 20 cupos libres»: cuenta todas las salidas del mes; los cupos, solo de las que siguen en pie. */
export function monthSummary(dates: PlanDate[], { seats = true }: { seats?: boolean } = {}): string {
  const departures = `${dates.length} ${plural(dates.length, 'salida', 'salidas')}`;
  return seats ? `${departures} · ${seatsText(freeSeats(dates))}` : departures;
}

/** «9 salidas activas · 1 cancelada · 114 cupos libres», el pie del diálogo (sobre las próximas). */
export function scheduleSummary(upcoming: PlanDate[]): string {
  if (upcoming.length === 0) return 'Sin salidas próximas';
  const cancelledCount = upcoming.filter(isCancelled).length;
  const active = upcoming.length - cancelledCount;
  return [
    `${active} ${plural(active, 'salida activa', 'salidas activas')}`,
    cancelledCount > 0 && `${cancelledCount} ${plural(cancelledCount, 'cancelada', 'canceladas')}`,
    seatsText(freeSeats(upcoming)),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** El cupo de una fecha nueva va de 1 a 40. */
export const MIN_SPOTS = 1;
export const MAX_SPOTS = 40;

const clampSpots = (n: number) => Math.min(MAX_SPOTS, Math.max(MIN_SPOTS, n));

/** El cupo tras «−» o «+»; un campo vacío arranca en el mínimo. */
export function stepSpots(spots: number | null, delta: 1 | -1): number {
  return spots == null ? MIN_SPOTS : clampSpots(spots + delta);
}

/**
 * Lo que dice el error cuando la fecha ya no tiene los cupos que se cargaron: alguien reservó entre medias, o es un
 * reintento de un cambio que ya se guardó (se perdió la respuesta). En los dos casos lo correcto es recargar.
 */
export const SPOTS_CHANGED_MESSAGE =
  'Los cupos de esta fecha ya no son los que cargaste: alguien reservó o el cambio ya se había guardado. Recarga la lista para ver los actuales.';

export const SPOTS_BELOW_RESERVED_MESSAGE = 'El cupo no puede ser menor que las personas que ya reservaron.';

/**
 * Hasta dónde se puede mover el cupo de una fecha que ya existe: no baja de las personas reservadas (ni de 1) y sube
 * hasta 40; una fecha que ya trae más (de la app o de la semilla) conserva su tope para no obligar a bajarla.
 */
export function spotsLimits(planDate: SeatsOf): { min: number; max: number } {
  return { min: Math.max(MIN_SPOTS, reservedSeats(planDate)), max: Math.max(MAX_SPOTS, planDate.cupo_total) };
}

/** Por qué el cupo escrito no sirve para esa fecha (vacío, con decimales o fuera de sus límites), o null si sirve. */
export function spotsProblem(planDate: SeatsOf, spots: number | null): string | null {
  const { min, max } = spotsLimits(planDate);
  if (spots != null && Number.isInteger(spots) && spots >= min && spots <= max) return null;
  const reserved = reservedSeats(planDate);
  return `El cupo va de ${min} a ${max}${reserved > 0 ? ` (ya hay ${reserved} ${plural(reserved, 'reservado', 'reservados')})` : ''}.`;
}

/** Se ofrece el control de cupo: una salida próxima y en pie (libre, con reservas o llena). */
export function canEditSpots(
  plan: Pick<Plan, 'hora_salida'>,
  planDate: Pick<PlanDate, 'fecha' | 'cupo_total' | 'cupo_disponible' | 'cancelada_at'>,
  now = new Date(),
): boolean {
  const status = dateStatus(plan, planDate, now);
  return status !== 'cancelled' && status !== 'past';
}

/** Cuántas salidas se agregan como máximo de una vez. */
export const BULK_MAX_DATES = 60;

/** Días que se recorren como máximo (unos 10 años): un «Hasta» muy lejano no congela la vista previa. */
const MAX_SCAN_DAYS = 3660;

/** Los chips de días, de lunes a domingo; `day` es el de `Date#getUTCDay` (0 = domingo). */
export const WEEKDAYS = [
  { day: 1, short: 'L', name: 'lunes' },
  { day: 2, short: 'M', name: 'martes' },
  { day: 3, short: 'M', name: 'miércoles' },
  { day: 4, short: 'J', name: 'jueves' },
  { day: 5, short: 'V', name: 'viernes' },
  { day: 6, short: 'S', name: 'sábado' },
  { day: 0, short: 'D', name: 'domingo' },
] as const;

export interface BulkRequest {
  from: string;
  to: string;
  weekdays: readonly number[];
  spots: number | null;
}

export interface BulkPreview {
  /** Las fechas nuevas, en orden; vacío si hay un problema. */
  dates: string[];
  /** Las que el plan ya tiene (aunque estén canceladas) y se omiten. */
  skipped: string[];
  /** Por qué no se puede agregar todavía; null si se puede. */
  problem: string | null;
}

const isoToUtc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const DAY_MS = 86_400_000;

/**
 * Las fechas que se agregarían: los días de la semana elegidos entre «Desde» y «Hasta» (ambos incluidos), desde hoy
 * en adelante, sin las que el plan ya tiene (`unique (plan_id, fecha)`: una cancelada tampoco se repite).
 */
export function bulkPreview(request: BulkRequest, existing: readonly string[], today: string, max = BULK_MAX_DATES): BulkPreview {
  const fail = (problem: string, skipped: string[] = []): BulkPreview => ({ dates: [], skipped, problem });
  const { from, to, weekdays, spots } = request;

  if (!from || !to) return fail('Elige las fechas «Desde» y «Hasta».');
  if (to < from) return fail('«Hasta» no puede ser antes de «Desde».');
  if (to < today) return fail('Elige fechas desde hoy en adelante.');
  if (weekdays.length === 0) return fail('Elige al menos un día de la semana.');
  if (spots == null || !Number.isInteger(spots) || spots < MIN_SPOTS || spots > MAX_SPOTS) {
    return fail(`El cupo de cada salida va de ${MIN_SPOTS} a ${MAX_SPOTS}.`);
  }

  const taken = new Set(existing);
  const days = new Set(weekdays);
  const dates: string[] = [];
  const skipped: string[] = [];
  const end = isoToUtc(to);
  let t = isoToUtc(from < today ? today : from);
  for (let scanned = 0; t <= end && scanned < MAX_SCAN_DAYS; scanned++, t += DAY_MS) {
    const day = new Date(t);
    if (!days.has(day.getUTCDay())) continue;
    const iso = day.toISOString().slice(0, 10);
    if (taken.has(iso)) {
      skipped.push(iso);
    } else {
      dates.push(iso);
      if (dates.length > max) return fail(`Son más de ${max} salidas: acorta el rango o elige menos días.`);
    }
  }
  // Se cortó el recorrido antes de llegar a «Hasta»: el rango es demasiado largo para cualquier tope razonable.
  if (t <= end) return fail(`Son más de ${max} salidas: acorta el rango o elige menos días.`);

  if (dates.length === 0) {
    return skipped.length > 0
      ? fail('Todas esas fechas ya existen en el plan.', skipped)
      : fail('No hay fechas con esos días en el rango.');
  }
  return { dates, skipped, problem: null };
}

/** «Se agregarán 9 salidas de 16 cupos cada una.» */
export function bulkHeadline(count: number, spots: number): string {
  const seats = `${spots} ${plural(spots, 'cupo', 'cupos')}`;
  return count === 1 ? `Se agregará 1 salida de ${seats}.` : `Se agregarán ${count} salidas de ${seats} cada una.`;
}

/** «Se omiten 2 fechas que ya existen: sáb, 13 de feb y vie, 5 de mar.»; null si no se omite ninguna. */
export function bulkSkippedText(skipped: string[]): string | null {
  if (skipped.length === 0) return null;
  const list = joinNames(skipped.map(shortDate));
  return skipped.length === 1
    ? `Se omite 1 fecha que ya existe: ${list}.`
    : `Se omiten ${skipped.length} fechas que ya existen: ${list}.`;
}
