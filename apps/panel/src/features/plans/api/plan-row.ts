/**
 * La traducción entre la fila de `plans` y el borrador del formulario (`PlanDraft`): leer un plan para editarlo y
 * escribir el borrador como columnas.
 *
 * El itinerario se guarda como jsonb con las claves `dia`, `hora` y `actividad` (las lee también la app del viajero):
 * `{ "dia": 2, "hora": "07:30", "actividad": "…" }`, sin `dia` en los planes de un solo día, y en orden cronológico.
 * El pin del mapa va en `punto_encuentro_lat` / `punto_encuentro_lng` (0027), las dos o ninguna, con 6 decimales.
 */

import { shortTime } from '../model/policy';
import { itineraryDayCount, sortSteps, stepFromStored } from '../model/itinerary';
import { coordinatesFromPair, roundCoordinate } from '../model/meeting-point';
import type { CategoryValue, Plan, PlanDraft } from '../model/plan';

/** La fila de un plan guardado como borrador del formulario (copia las listas para poder editarlas). */
export function planToDraft(p: Plan): PlanDraft {
  return {
    id: p.id,
    title: p.titulo,
    destination: p.destino,
    category: p.categoria as CategoryValue,
    priceCop: p.precio_cop,
    summary: p.resumen,
    description: p.descripcion,
    durationText: p.duracion_texto,
    meetingPoint: p.punto_encuentro,
    meetingPointCoordinates: coordinatesFromPair(p.punto_encuentro_lat, p.punto_encuentro_lng),
    includes: [...p.incluye],
    includesTransport: p.incluye_transporte,
    includesFood: p.incluye_comida,
    includesLodging: p.incluye_hospedaje,
    itinerary: sortSteps((p.itinerario ?? []).map((i) => stepFromStored({ day: i.dia, time: i.hora, activity: i.actividad }))),
    cancellationPolicy: p.politica_cancelacion,
    policyNotes: p.politica_notas ?? '',
    freeCancellationHours: p.horas_cancelacion_gratuita,
    partialRefundHours: p.horas_reembolso_parcial,
    partialRefundPercent: p.porcentaje_reembolso_parcial,
    departureTime: shortTime(p.hora_salida),
    photos: [...p.fotos],
  };
}

function durationHours(text: string): number {
  const t = text.toLowerCase();
  const m = /(\d+(?:[.,]\d+)?)/.exec(t);
  const n = m ? parseFloat(m[1].replace(',', '.')) : null;
  if (t.includes('minuto')) return n ? Math.round((n / 60) * 100) / 100 : 0.5;
  if (t.includes('hora')) return n ?? 4;
  if (t.includes('día') || t.includes('dia')) return n === 2 ? 40 : (n ?? 1) * 12;
  return 12;
}

export function draftToRow(d: PlanDraft) {
  const multiDay = itineraryDayCount(d.durationText) > 1;
  const pin = d.meetingPointCoordinates;
  return {
    titulo: d.title,
    destino: d.destination,
    categoria: d.category,
    precio_cop: d.priceCop,
    resumen: d.summary,
    descripcion: d.description,
    duracion_texto: d.durationText,
    duracion_horas: durationHours(d.durationText),
    punto_encuentro: d.meetingPoint,
    punto_encuentro_lat: pin ? roundCoordinate(pin.latitude) : null,
    punto_encuentro_lng: pin ? roundCoordinate(pin.longitude) : null,
    incluye: d.includes,
    incluye_transporte: d.includesTransport,
    incluye_comida: d.includesFood,
    incluye_hospedaje: d.includesLodging,
    itinerario: sortSteps(d.itinerary).map((s) =>
      multiDay ? { dia: s.day, hora: s.time, actividad: s.activity.trim() } : { hora: s.time, actividad: s.activity.trim() },
    ),
    politica_cancelacion: d.cancellationPolicy,
    politica_notas: d.policyNotes ?? '',
    horas_cancelacion_gratuita: d.freeCancellationHours,
    // Un campo numérico vacío llega como undefined: la BD necesita null para borrar el tramo parcial.
    horas_reembolso_parcial: d.partialRefundHours ?? null,
    porcentaje_reembolso_parcial: d.partialRefundPercent ?? null,
    hora_salida: d.departureTime,
    fotos: d.photos,
  };
}
