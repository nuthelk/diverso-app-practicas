import { asStringOr, type Row } from './row';

/**
 * El día viejo dentro de la hora (`'Día 1 - 07:30'`, del seed y de los planes creados antes de que
 * el panel escribiera `dia`): «Día»/«Dia» en cualquier caja (también con la tilde combinada), el
 * número pegado o con espacios y, antes de la hora, un guion, una raya (U+2010–U+2015), dos puntos,
 * una coma, un punto medio o solo espacios. Los caracteres van escapados: así se ven en el código.
 */
const LEGACY_DAY = /^d(?:\u00ED|i\u0301|i)a\s*(\d+)(?:\s*[-\u2010-\u2015:,\u00B7|]\s*|\s+|$)(.*)$/iu;

/** «7:30», «07:30» o «07:30:00» (24 h). */
const CLOCK_TIME = /^(\d{1,2}):(\d{2})(?::\d{2})?$/;

/** Minutos desde la medianoche de una hora «HH:MM» válida; null si el texto no es una hora. */
function minutesOf(time: string): number | null {
  const match = CLOCK_TIME.exec(time);
  if (match === null) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

/** La hora como «HH:MM» si lo es («7:30» → «07:30»); si no, el texto tal cual (no se pierde). */
function cleanTime(text: string): string {
  const minutes = minutesOf(text);
  if (minutes === null) return text;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Un día del plan (`dia`): entero ≥ 1, como número o como texto («2»); si no, null. */
function dayOf(value: unknown): number | null {
  const day = typeof value === 'string' && /^\s*\d+\s*$/.test(value) ? Number(value) : value;
  return typeof day === 'number' && Number.isInteger(day) && day >= 1 ? day : null;
}

/** Separa el día viejo de la hora: `'Día 2 - 07:30'` → día 2 y `'07:30'`; si no lo trae, día null y el texto. */
function splitLegacyDay(text: string): { day: number | null; rest: string } {
  const match = LEGACY_DAY.exec(text);
  const day = match === null ? null : dayOf(Number(match[1]));
  return day === null ? { day: null, rest: text } : { day, rest: match![2]!.trim() };
}

/**
 * Elemento del `jsonb` `plans.itinerario`. El panel escribe `{ dia, hora: 'HH:MM', actividad }` (sin
 * `dia` en los planes de un día); los planes viejos traen el día dentro de la hora
 * (`{ hora: 'Día 1 - 07:30' }`). Las dos formas terminan en lo mismo: [day] y la hora limpia.
 */
export class ItineraryStep {
  /** Día del plan (1, 2…); null si el paso no lo dice (los planes de un día). */
  readonly day: number | null;
  /** «07:30» (24 h) o, si la agencia escribió otra cosa («Al llegar»), ese texto tal cual. */
  readonly time: string;
  readonly activity: string;

  constructor(d: { day?: number | null; time: string; activity: string }) {
    this.day = d.day ?? null;
    this.time = d.time;
    this.activity = d.activity;
  }

  /** `dia` manda sobre el día viejo de la hora; la hora sale sin el día y como «HH:MM» si lo es. */
  static fromMap(map: Row): ItineraryStep {
    const raw = typeof map['hora'] === 'string' ? map['hora'].trim() : '';
    const legacy = splitLegacyDay(raw);
    return new ItineraryStep({
      day: dayOf(map['dia']) ?? legacy.day,
      time: cleanTime(legacy.rest),
      activity: asStringOr(map['actividad'], ''),
    });
  }
}

/** Los pasos de un día del itinerario; [day] null = sin día (un plan de un día, o pasos antes del primer día). */
export interface ItineraryDay {
  readonly day: number | null;
  readonly steps: readonly ItineraryStep[];
}

/**
 * El itinerario para mostrar: por (día, hora) y agrupado por día. Un paso sin día sigue en el día del
 * anterior (los que van antes del primer día marcado quedan en un grupo sin día al comienzo: no se
 * inventa el día). Un paso sin hora válida sigue al paso que lo precedía (al comienzo de su día si es
 * el primero); entre sí, y a igual día y hora, se respeta el orden original. Un plan sin días da un
 * solo grupo con [day] null.
 */
export function itineraryDays(steps: readonly ItineraryStep[]): ItineraryDay[] {
  let day: number | null = null;
  let minutes = -1;
  const keyed = steps.map((step, index) => {
    if (step.day !== null && step.day !== day) {
      day = step.day;
      minutes = -1;
    }
    minutes = minutesOf(step.time) ?? minutes;
    return { step, day, minutes, index };
  });
  keyed.sort((a, b) => (a.day ?? 0) - (b.day ?? 0) || a.minutes - b.minutes || a.index - b.index);

  const days: { day: number | null; steps: ItineraryStep[] }[] = [];
  for (const { step, day: stepDay } of keyed) {
    const last = days[days.length - 1];
    if (last !== undefined && last.day === stepDay) last.steps.push(step);
    else days.push({ day: stepDay, steps: [step] });
  }
  return days;
}

/** Los pasos en el orden en que se muestran (los de [itineraryDays], uno tras otro). */
export function sortedItinerary(steps: readonly ItineraryStep[]): ItineraryStep[] {
  return itineraryDays(steps).flatMap((d) => d.steps);
}

/** El título de un día del itinerario: «Día 2». */
export function itineraryDayLabel(day: number): string {
  return `Día ${day}`;
}
