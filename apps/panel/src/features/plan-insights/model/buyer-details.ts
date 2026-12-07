/** Cómo se leen los datos completos de un viajero: documento («CC 1.037.654.321») y nacimiento con su edad. */

import { bogotaDate } from '@/features/plans/model/plan';
import { plural } from '@/shared/lib/format';

const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Valores del enum `document_type`: cómo se escribe cada uno y si su número se agrupa en miles. */
const DOCUMENT_TYPES: Record<string, { label: string; grouped: boolean }> = {
  cc: { label: 'CC', grouped: true },
  ce: { label: 'CE', grouped: true },
  ti: { label: 'TI', grouped: true },
  pasaporte: { label: 'Pasaporte', grouped: false },
  ppt: { label: 'PPT', grouped: false },
  rc: { label: 'Registro civil', grouped: false },
};

/** «CC 1.037.654.321»; los números de cédula van en miles y los demás tal cual. Sin número, «No registrado». */
export function documentText(type: string | null, number: string | null): string {
  if (!number) return 'No registrado';
  if (type === null) return number;
  const known = DOCUMENT_TYPES[type];
  const shown = known?.grouped && /^[1-9]\d*$/.test(number) ? number.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : number;
  return `${known?.label ?? type.toUpperCase()} ${shown}`;
}

/** Años cumplidos en `today` (yyyy-mm-dd) por quien nació en `birthDate` (yyyy-mm-dd). */
export function ageOn(birthDate: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

/** Se es menor de edad por debajo de esta edad (Código Civil colombiano: 18 años). */
const ADULT_AGE = 18;

/** Si quien nació en `birthDate` aún no cumple 18 el día `tripDate` (yyyy-mm-dd): la edad que cuenta es la de la salida. */
export const isMinorOn = (birthDate: string, tripDate: string): boolean => ageOn(birthDate, tripDate) < ADULT_AGE;

/** «14 de mar de 1996 (30 años)», con la edad de hoy en Bogotá; sin fecha, «No registrada». */
export function birthText(birthDate: string | null, now = new Date()): string {
  if (!birthDate) return 'No registrada';
  const age = ageOn(birthDate, bogotaDate(now));
  const day = Number(birthDate.slice(8, 10));
  const month = SHORT_MONTHS[Number(birthDate.slice(5, 7)) - 1];
  return `${day} de ${month} de ${birthDate.slice(0, 4)} (${age} ${plural(age, 'año', 'años')})`;
}
