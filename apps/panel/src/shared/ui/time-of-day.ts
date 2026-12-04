/**
 * La hora del día (HH:MM, 24 h) tal como la escribe o la elige la persona en `TimeField`: la máscara mientras se
 * escribe, la lectura al terminar y las dos columnas del selector. Sin React ni DOM, para probarla sola.
 */

/** Las horas de la primera columna: 00 a 23. */
export const HOURS: readonly string[] = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));

/** Los minutos de la segunda columna: de 5 en 5. */
const MINUTE_STEPS: readonly string[] = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

/** Caracteres de «HH:MM». */
const MAX_LENGTH = 5;

/** «HH:MM» desde sus partes en número, o null si no es una hora de 00:00 a 23:59. */
function toTime(hours: number, minutes: number): string | null {
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Lo escrito, leído al terminar (salir del campo, Enter): «7:30», «730», «0730» → «07:30»; «1945» → «19:45»;
 * solo la hora («7», «19») es en punto. null si no es una hora de 00:00 a 23:59.
 */
export function parseTimeText(text: string): string | null {
  const t = text.trim();
  const withColon = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (withColon) return toTime(Number(withColon[1]), Number(withColon[2]));
  if (/^\d{3,4}$/.test(t)) return toTime(Number(t.slice(0, -2)), Number(t.slice(-2)));
  if (/^\d{1,2}$/.test(t)) return toTime(Number(t), 0);
  return null;
}

/**
 * La máscara mientras se escribe: solo cifras y dos puntos (hasta 5), y lo que ya no puede ser otra cosa se muestra
 * como HH:MM. Cuatro cifras («1945» → «19:45»), tres que solo pueden ser H:MM porque la hora empieza en 3–9
 * («730» → «07:30») y «7:30» → «07:30». Lo ambiguo («123» puede seguir a «1234») queda como está.
 */
export function formatTypedTime(raw: string): string {
  const t = raw.replace(/[^\d:]/g, '').slice(0, MAX_LENGTH);
  if (/^\d{4}$/.test(t)) return `${t.slice(0, 2)}:${t.slice(2)}`;
  if (/^[3-9]\d{2}$/.test(t)) return `0${t[0]}:${t.slice(1)}`;
  if (/^\d:\d{2}$/.test(t)) return `0${t}`;
  return t;
}

/** La hora que lo escrito ya dice sin dudas (HH:MM completo y válido), para emitirla mientras se escribe; si no, null. */
export function typedTime(text: string): string | null {
  return /^\d{2}:\d{2}$/.test(text) ? parseTimeText(text) : null;
}

/** Hora y minutos de un «HH:MM» válido, o null. */
export function splitTime(time: string): { hour: string; minute: string } | null {
  return /^\d{2}:\d{2}$/.test(time) ? { hour: time.slice(0, 2), minute: time.slice(3) } : null;
}

/** Los minutos de la columna: de 5 en 5, más el elegido en su lugar si no es múltiplo de 5 (para verlo elegido). */
export function minuteOptions(selected: string | null): string[] {
  if (selected === null || MINUTE_STEPS.includes(selected)) return [...MINUTE_STEPS];
  return [...MINUTE_STEPS, selected].sort();
}

/** Elegir la hora: conserva los minutos (o 00 si todavía no hay hora). */
export function withHour(time: string, hour: string): string {
  return `${hour}:${splitTime(time)?.minute ?? '00'}`;
}

/** Elegir los minutos: conserva la hora (o 00 si todavía no hay hora). */
export function withMinute(time: string, minute: string): string {
  return `${splitTime(time)?.hour ?? '00'}:${minute}`;
}
