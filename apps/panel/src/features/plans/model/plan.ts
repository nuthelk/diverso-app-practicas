/** El plan (tablas `plans` y `plan_dates`) y su borrador de formulario; el paso fila ↔ borrador vive en `api/plan-row.ts`. */

import type { Agency } from '@/features/agencies/model/agency';
import { plural } from '@/shared/lib/format';
import type { ItineraryStep } from './itinerary';
import type { Coordinates } from './meeting-point';
import { shortTime } from './policy';

export type PlanStatus = 'borrador' | 'publicado';

export interface PlanDate {
  id: string;
  plan_id: string;
  fecha: string; // yyyy-mm-dd
  cupo_total: number;
  cupo_disponible: number;
  /** timestamptz: cuándo la agencia (o el admin) canceló la salida; null si sigue en pie. Solo lo escribe `salidas-cancelar`. */
  cancelada_at: string | null;
  /** El motivo que ven los viajeros; null si no está cancelada. */
  motivo_cancelacion: string | null;
}

export interface Plan {
  id: string;
  agency_id: string;
  titulo: string;
  destino: string;
  categoria: string;
  resumen: string;
  descripcion: string;
  duracion_texto: string;
  punto_encuentro: string;
  /** numeric(8,6), con `punto_encuentro_lng`: el pin del mapa (0027). Null (las dos) si el plan no tiene pin. */
  punto_encuentro_lat: number | null;
  /** numeric(9,6), con `punto_encuentro_lat`. */
  punto_encuentro_lng: number | null;
  precio_cop: number;
  incluye: string[];
  incluye_transporte: boolean;
  incluye_comida: boolean;
  incluye_hospedaje: boolean;
  /** jsonb; `dia` solo en planes de varios días. Los datos viejos traen el día dentro de `hora` («Día 1 - 07:30»). */
  itinerario: { dia?: number; hora: string; actividad: string }[];
  politica_cancelacion: string;
  /** Frases del plan que no son política (el texto de arriba = política de los números + estas notas). */
  politica_notas: string;
  horas_cancelacion_gratuita: number;
  horas_reembolso_parcial: number | null;
  porcentaje_reembolso_parcial: number | null;
  /** time de Postgres: «06:00:00». */
  hora_salida: string;
  fotos: string[];
  estado: PlanStatus;
  rating_promedio: number;
  reviews_count: number;
  agencies: Agency | null;
  plan_dates: PlanDate[];
}

export const CATEGORIES = [
  { value: 'aventura', label: 'Aventura', emoji: '🧭' },
  { value: 'naturaleza', label: 'Naturaleza', emoji: '🌿' },
  { value: 'cultura', label: 'Cultura', emoji: '🏘️' },
  { value: 'gastronomia', label: 'Gastronomía', emoji: '🍽️' },
  { value: 'relax', label: 'Relax', emoji: '💤' },
  { value: 'urbano', label: 'Urbano', emoji: '🏙️' },
] as const;

export type CategoryValue = (typeof CATEGORIES)[number]['value'];

/** El nombre de una categoría para mostrarlo («naturaleza» → «Naturaleza»); un valor desconocido se muestra tal cual. */
export function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export interface PlanDraft {
  id: string | null;
  title: string;
  destination: string;
  category: CategoryValue;
  priceCop: number;
  summary: string;
  description: string;
  durationText: string;
  meetingPoint: string;
  /** El pin del mapa (opcional e independiente de la dirección escrita). */
  meetingPointCoordinates: Coordinates | null;
  includes: string[];
  includesTransport: boolean;
  includesFood: boolean;
  includesLodging: boolean;
  /** En orden cronológico (día, hora); ver `model/itinerary.ts`. */
  itinerary: ItineraryStep[];
  /** Texto derivado de los números de abajo y de las notas (lo genera withGeneratedPolicy al guardar). */
  cancellationPolicy: string;
  /** Frases opcionales que no son política (p. ej. «Avisar restricciones alimentarias.»); van tras el texto generado. */
  policyNotes: string;
  freeCancellationHours: number;
  partialRefundHours: number | null;
  partialRefundPercent: number | null;
  /** HH:MM, hora de Colombia: base de la ventana de cancelación. */
  departureTime: string;
  photos: string[];
}

export function emptyDraft(): PlanDraft {
  return {
    id: null,
    title: '',
    destination: '',
    category: 'aventura',
    priceCop: 0,
    summary: '',
    description: '',
    durationText: '1 día',
    meetingPoint: '',
    meetingPointCoordinates: null,
    includes: [],
    includesTransport: true,
    includesFood: false,
    includesLodging: false,
    itinerary: [],
    cancellationPolicy: '',
    policyNotes: '',
    freeCancellationHours: 48,
    partialRefundHours: null,
    partialRefundPercent: null,
    departureTime: '06:00',
    photos: [],
  };
}

/** La lista con el ítem nuevo, o null si está vacío o ya estaba. */
export function addInclude(includes: string[], text: string): string[] | null {
  const v = text.trim();
  return v && !includes.includes(v) ? [...includes, v] : null;
}

/** Bogotá no tiene horario de verano: UTC−5 todo el año (el servidor usa 'America/Bogota'). */
const BOGOTA_OFFSET_MS = 5 * 3_600_000;

/**
 * Instante (UTC) en que parte una fecha del plan: el día de la fecha + `hora_salida` en hora de Bogotá.
 * Es la misma cuenta del servidor (`(fecha + hora_salida) at time zone 'America/Bogota'`) y de la app del
 * viajero, y no depende de la zona horaria del navegador.
 */
export function departureOf(plan: Pick<Plan, 'hora_salida'>, planDate: Pick<PlanDate, 'fecha'>): Date {
  const [y, m, d] = planDate.fecha.split('-').map(Number);
  const [hh, mm, ss] = shortTime(plan.hora_salida).split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm, ss || 0) + BOGOTA_OFFSET_MS);
}

/** La salida ya ocurrió o es justo ahora: no es una salida próxima (como `yaSalio` del viajero). */
export function hasDeparted(plan: Pick<Plan, 'hora_salida'>, planDate: Pick<PlanDate, 'fecha'>, now = new Date()): boolean {
  return departureOf(plan, planDate).getTime() <= now.getTime();
}

/** El día de calendario (yyyy-mm-dd) que es [ahora] en Bogotá, sin importar la zona del navegador. */
export function bogotaDate(now = new Date()): string {
  return new Date(now.getTime() - BOGOTA_OFFSET_MS).toISOString().slice(0, 10);
}

/** La salida está cancelada: no se vende, no se edita ni se elimina (la guardia de 0021 lo impide). */
export function isCancelled(planDate: Pick<PlanDate, 'cancelada_at'>): boolean {
  return planDate.cancelada_at != null;
}

/**
 * Se ofrece «Cancelar salida»: no partió, no está cancelada y tiene personas reservadas (cupo total − disponible).
 * Sin reservas se sigue usando «Eliminar fecha» (OK-3).
 */
export function canCancelDeparture(
  plan: Pick<Plan, 'hora_salida'>,
  planDate: Pick<PlanDate, 'fecha' | 'cupo_total' | 'cupo_disponible' | 'cancelada_at'>,
  now = new Date(),
): boolean {
  return !isCancelled(planDate) && !hasDeparted(plan, planDate, now) && planDate.cupo_total - planDate.cupo_disponible > 0;
}

/** Fechas con cupos que aún no parten (fecha + hora de salida en Bogotá) y no están canceladas, ordenadas. */
export function upcomingDates(plan: Plan, now = new Date()): PlanDate[] {
  return plan.plan_dates
    .filter((d) => !isCancelled(d) && !hasDeparted(plan, d, now) && d.cupo_disponible > 0)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** «3 planes · 2 publicados»: la línea de contexto bajo el título de «Planes». */
export function plansSummary(plans: Pick<Plan, 'estado'>[]): string {
  const published = plans.filter((p) => p.estado === 'publicado').length;
  return `${plans.length} ${plural(plans.length, 'plan', 'planes')} · ${published} ${plural(published, 'publicado', 'publicados')}`;
}

/** El motivo por el que el precio no sirve (un precio vacío o 0 no se guarda), o undefined si es válido. */
export function priceError(price: number | null | undefined): string | undefined {
  return price != null && price > 0 ? undefined : 'El precio debe ser mayor a 0.';
}
