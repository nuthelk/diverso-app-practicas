import { localDate } from './dates';

/**
 * Bogotá es UTC-5 todo el año (Colombia no tiene horario de verano). El servidor interpreta
 * `plan_dates.fecha` + `plans.hora_salida` en esta zona (`at time zone 'America/Bogota'`).
 *
 * Todo lo que se le muestra al viajero (horas de salida, vencimientos, «hoy», el mes del alta) se lee
 * en el reloj de Bogotá, NO en el del teléfono (decisión del 2026-11-28): las salidas son en
 * Antioquia y un teléfono en otra zona (o un emulador en UTC) vería una salida de las 06:00 a las
 * 11:00. Este archivo es el único lugar que hace esa cuenta.
 */
export const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000;

/** Los campos de reloj de un instante en Bogotá. */
export interface BogotaClock {
  year: number;
  /** De 1 a 12. */
  month: number;
  day: number;
  /** 0 = domingo, como `Date#getDay()` (el índice de `SHORT_DAY_NAMES`). */
  weekday: number;
  hour: number;
  minute: number;
}

/** El reloj de Bogotá en [instant]: los campos UTC del instante corrido −5 h (sin usar la zona del teléfono). */
export function bogotaClock(instant: Date): BogotaClock {
  const b = new Date(instant.getTime() - BOGOTA_OFFSET_MS);
  return {
    year: b.getUTCFullYear(),
    month: b.getUTCMonth() + 1,
    day: b.getUTCDate(),
    weekday: b.getUTCDay(),
    hour: b.getUTCHours(),
    minute: b.getUTCMinutes(),
  };
}

/**
 * El día de calendario de [instant] en Bogotá, como medianoche LOCAL: la misma convención que las
 * `date` de Postgres (`plan_dates.fecha`, ver `dates.ts`), así se formatea con los mismos helpers
 * (`formatLongDate`, `SHORT_DAY_NAMES[d.getDay()]`…) y se compara con ellas.
 */
export function bogotaDay(instant: Date): Date {
  const c = bogotaClock(instant);
  return localDate(c.year, c.month, c.day);
}

/**
 * La fecha de hoy en Bogotá (medianoche local, sin hora), con [now] como reloj (por defecto, el
 * real). De 19:00 a 24:00 en Bogotá el reloj UTC ya marca el día siguiente: por eso no se usa la
 * fecha del teléfono ni la UTC.
 */
export function todayInBogota(now: Date = new Date()): Date {
  return bogotaDay(now);
}

const twoDigits = (n: number) => String(n).padStart(2, '0');

/** La hora de [instant] en Bogotá, de 24 horas con dos dígitos: «06:00», «22:30». */
export function bogotaTimeText(instant: Date): string {
  const c = bogotaClock(instant);
  return `${twoDigits(c.hour)}:${twoDigits(c.minute)}`;
}

/**
 * El instante en que el reloj de Bogotá marca [year]-[month]-[day] [hour]:[minute] (mes de 1 a 12;
 * desborda como `Date.UTC`). Lo inverso de [bogotaClock].
 */
export function bogotaInstant(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const d = new Date(0);
  // setUTCFullYear evita que los años 0–99 se lean como 1900–1999.
  d.setUTCFullYear(year, month - 1, day);
  d.setUTCHours(hour, minute, 0, 0);
  return new Date(d.getTime() + BOGOTA_OFFSET_MS);
}
