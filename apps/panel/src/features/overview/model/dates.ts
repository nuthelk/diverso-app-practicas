/** Fechas en español del Resumen. Las fechas son `yyyy-mm-dd` (día de calendario de Bogotá, como las salidas). */

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const SHORT_DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** Mediodía local de ese día: lejos de los cambios de día, sirve para sumar y comparar días sin zona. */
export const toDate = (iso: string) => new Date(iso + 'T12:00:00');

export function toISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function addDays(iso: string, days: number): string {
  const d = toDate(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

/** «Jueves 5 de noviembre» (o «Jueves 5 de nov» con mes corto). */
export function longDay(iso: string, month: 'long' | 'short' = 'long'): string {
  const d = toDate(iso);
  const day = DAYS[d.getDay()];
  const monthName = (month === 'long' ? MONTHS : SHORT_MONTHS)[d.getMonth()];
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} ${d.getDate()} de ${monthName}`;
}

/** «Viernes, 11 de diciembre»: la fecha de hoy sobre el título de la pantalla. */
export function dayLabel(iso: string): string {
  const d = toDate(iso);
  const day = DAYS[d.getDay()];
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

/** «lunes 14 dic»: el día de la semana completo y el mes corto, en minúscula (para una frase o una etiqueta). */
export function weekdayDate(iso: string): string {
  const d = toDate(iso);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

/** «30 nov». */
export function dayMonth(iso: string): string {
  const d = toDate(iso);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

/** Cuántos días tiene un rango, con los dos extremos («2026-11-01» a «2026-11-30»: 30). */
export function daysIn(from: string, to: string): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000) + 1;
}

/** «Actualizado ahora», «Actualizado hace 2 min» o «Actualizado hace 3 h»: cuánto hace que se trajeron los datos. */
export function freshnessText(loadedAt: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - loadedAt.getTime()) / 60_000);
  if (minutes < 1) return 'Actualizado ahora';
  return minutes < 60 ? `Actualizado hace ${minutes} min` : `Actualizado hace ${Math.floor(minutes / 60)} h`;
}

/** «lun 9 nov». */
export function shortDay(iso: string): string {
  const d = toDate(iso);
  return `${SHORT_DAYS[d.getDay()]} ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

/** «lun»: el día de la semana, abreviado. */
export const dayAbbr = (iso: string) => SHORT_DAYS[toDate(iso).getDay()];

/** «Del 2 al 8 de noviembre» o, si cruza de mes, «Del 26 de octubre al 1 de noviembre». */
export function rangeText(start: string, end: string): string {
  const a = toDate(start);
  const b = toDate(end);
  const endMonth = MONTHS[b.getMonth()];
  return a.getMonth() === b.getMonth()
    ? `Del ${a.getDate()} al ${b.getDate()} de ${endMonth}`
    : `Del ${a.getDate()} de ${MONTHS[a.getMonth()]} al ${b.getDate()} de ${endMonth}`;
}

/** Primer día del mes de esa fecha. */
export const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;

/** Último día del mes de esa fecha. */
export function monthEnd(iso: string): string {
  const d = toDate(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
}

/** Esa fecha `months` meses después (o antes): el mismo día, o el último del mes si ese mes no lo tiene. */
export function addMonths(iso: string, months: number): string {
  const d = toDate(iso);
  const month = d.getMonth() + months;
  const last = new Date(d.getFullYear(), month + 1, 0, 12).getDate();
  return toISO(new Date(d.getFullYear(), month, Math.min(d.getDate(), last), 12));
}

/** «lun 9 nov», «5–11 nov» o, si cruza de mes, «28 oct – 3 nov»: para el chip del período. */
export function shortRange(start: string, end: string): string {
  if (start === end) return shortDay(start);
  const a = toDate(start);
  const b = toDate(end);
  return a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()
    ? `${a.getDate()}–${b.getDate()} ${SHORT_MONTHS[b.getMonth()]}`
    : `${a.getDate()} ${SHORT_MONTHS[a.getMonth()]} – ${b.getDate()} ${SHORT_MONTHS[b.getMonth()]}`;
}

/** «Jueves 5 de noviembre» si es un solo día; si no, como `rangeText`. */
export const longRange = (start: string, end: string) => (start === end ? longDay(start) : rangeText(start, end));
