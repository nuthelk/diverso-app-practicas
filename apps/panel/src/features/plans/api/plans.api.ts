import { supabase } from '@/shared/api/supabase';
import type { Plan, PlanDate, PlanDraft } from '../model/plan';
import { reservedSeats, SPOTS_BELOW_RESERVED_MESSAGE, SPOTS_CHANGED_MESSAGE, spotsProblem } from '../model/plan-dates';
import { draftToRow } from './plan-row';
import { previewFromRow, resultFromBody, type CancellationBody, type PreviewRow } from './cancellation-row';
import { withGeneratedPolicy } from '../model/policy';
import { PHOTO_LIMIT_MESSAGE } from '../model/photos';
import type { CancellationPreview, CancellationResult } from '../model/departure-cancellation';

export async function myPlans(agencyId: string): Promise<Plan[]> {
  const { data, error } = await supabase
    .from('plans')
    .select('*, agencies(*), plan_dates(*)')
    .eq('agency_id', agencyId)
    .order('created_at', { ascending: false })
    .order('fecha', { ascending: true, referencedTable: 'plan_dates' });
  if (error) throw error;
  return (data ?? []) as Plan[];
}

/**
 * Un plan de la agencia (con su agencia y sus fechas en orden), o null si no existe o es de otra: el plan publicado de
 * otra agencia también lo lee RLS, por eso se filtra por `agency_id`. Un id que no es un uuid (una dirección escrita a
 * mano) tampoco es un plan.
 */
export async function agencyPlan(agencyId: string, planId: string): Promise<Plan | null> {
  const { data, error } = await supabase
    .from('plans')
    .select('*, agencies(*), plan_dates(*)')
    .eq('id', planId)
    .eq('agency_id', agencyId)
    .order('fecha', { ascending: true, referencedTable: 'plan_dates' })
    .maybeSingle();
  if (error) {
    if ((error as { code?: string }).code === '22P02') return null;
    throw error;
  }
  return (data as Plan | null) ?? null;
}

export async function createPlan(agencyId: string, draft: PlanDraft): Promise<string> {
  const { data, error } = await supabase
    .from('plans')
    .insert({ ...draftToRow(withGeneratedPolicy(draft)), agency_id: agencyId })
    .select('id')
    .single();
  if (error) throw planWriteError(error);
  return (data as { id: string }).id;
}

export async function updatePlan(draft: PlanDraft): Promise<void> {
  const { error } = await supabase
    .from('plans')
    .update(draftToRow(withGeneratedPolicy(draft)))
    .eq('id', draft.id!);
  if (error) throw planWriteError(error);
}

/**
 * El error de guardar un plan, con el tope de fotos explicado: el check de la base sobre `plans.fotos` (SQLSTATE
 * 23514) llega con el nombre de la restricción en el mensaje. Se mira solo el mensaje: el detalle trae la fila
 * rechazada, y su texto (una descripción que diga «fotos») no dice qué check falló. Lo demás pasa tal cual.
 */
function planWriteError(error: { code?: string; message?: string }): unknown {
  return error.code === '23514' && error.message?.includes('fotos') ? new Error(PHOTO_LIMIT_MESSAGE) : error;
}

export async function publishPlan(planId: string, published: boolean): Promise<void> {
  const { error } = await supabase
    .from('plans')
    .update({ estado: published ? 'publicado' : 'borrador' })
    .eq('id', planId);
  if (error) throw error;
}

export async function addPlanDate(
  planId: string,
  date: string,
  totalSpots: number,
): Promise<void> {
  const { error } = await supabase.from('plan_dates').insert({
    plan_id: planId,
    fecha: date,
    cupo_total: totalSpots,
    cupo_disponible: totalSpots,
  });
  if (error) throw error;
}

/**
 * Agrega varias fechas con el mismo cupo en una sola petición (un solo insert de varias filas): o entran todas o
 * ninguna. La lista ya viene sin las fechas que el plan tiene (`bulkPreview`); si igual choca con
 * `unique (plan_id, fecha)`, se lanza ese error.
 */
export async function addPlanDates(planId: string, dates: string[], totalSpots: number): Promise<void> {
  if (dates.length === 0) return;
  const { error } = await supabase.from('plan_dates').insert(
    dates.map((date) => ({ plan_id: planId, fecha: date, cupo_total: totalSpots, cupo_disponible: totalSpots })),
  );
  if (error) throw error;
}

/**
 * Cambia el cupo total de una fecha conservando las personas reservadas (los libres son el total nuevo menos las
 * reservadas). El `update` solo aplica si la fecha sigue como se cargó (mismos cupos): una reserva que entró mientras
 * tanto lo cambió y, sin esa guarda, el cálculo la borraría y se vendería de más. Sin fila actualizada pide recargar.
 */
export async function updatePlanDateSpots(
  planDate: Pick<PlanDate, 'id' | 'cupo_total' | 'cupo_disponible'>,
  totalSpots: number,
): Promise<void> {
  const availableSpots = totalSpots - reservedSeats(planDate);
  if (availableSpots < 0) throw new Error(SPOTS_BELOW_RESERVED_MESSAGE);
  // Mismas reglas que el formulario (entero, de 1 a 40 o el tope que ya traía la fecha): la base no ve un cupo inválido.
  const problem = spotsProblem(planDate, totalSpots);
  if (problem) throw new Error(problem);
  const { data, error } = await supabase
    .from('plan_dates')
    .update({ cupo_total: totalSpots, cupo_disponible: availableSpots })
    .eq('id', planDate.id)
    .eq('cupo_total', planDate.cupo_total)
    .eq('cupo_disponible', planDate.cupo_disponible)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error(SPOTS_CHANGED_MESSAGE);
}

export async function deletePlanDate(planDateId: string): Promise<void> {
  const { error } = await supabase.from('plan_dates').delete().eq('id', planDateId);
  if (error) throw error;
}

/**
 * Lo que se cancelaría (o lo que se canceló) en una salida: viajeros, totales, anticipo y el estado de cada reembolso.
 * Solo lectura; la dueña o el admin (`NO_AUTORIZADO`, `FECHA_NO_EXISTE`).
 */
export async function departureCancellationPreview(planDateId: string): Promise<CancellationPreview> {
  const { data, error } = await supabase.rpc('vista_previa_cancelar_salida', { p_plan_date_id: planDateId });
  if (error) throw error;
  return previewFromRow(data as PreviewRow);
}

/**
 * Cancela la salida con su motivo y pide los reembolsos (Edge Function `salidas-cancelar`: la llave de Wompi vive
 * solo en el servidor). Con `reason` null es «Reintentar reembolsos»: la misma llamada sin motivo, idempotente.
 * La cancelación nunca se escribe directo en `plan_dates`: la guardia de 0021 lo rechaza.
 */
export async function cancelDeparture(planDateId: string, reason: string | null): Promise<CancellationResult> {
  const body = reason === null ? { plan_date_id: planDateId } : { plan_date_id: planDateId, motivo: reason.trim() };
  const { data, error } = await supabase.functions.invoke('salidas-cancelar', { body });
  if (error) throw await functionError(error);
  return resultFromBody(data as CancellationBody);
}

/**
 * El error de `functions.invoke` como un Error con el código que `errorMessage` traduce. supabase-js no lee el cuerpo
 * de un no-2xx: lo deja en `context` (la Response). Las funciones de Diverso responden `{ error, mensaje }`; el 401
 * del gateway trae su propio cuerpo, así que se decide por el estado. Sin código reconocible: ERROR_INTERNO.
 */
async function functionError(error: unknown): Promise<Error> {
  const response = (error as { context?: unknown }).context as Response | undefined;
  if (!response || typeof response.status !== 'number' || typeof response.json !== 'function') {
    return error instanceof Error ? error : new Error(String(error));
  }
  if (response.status === 401) return new Error('NO_AUTENTICADO');
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
  return new Error(typeof body?.error === 'string' ? body.error : 'ERROR_INTERNO');
}
