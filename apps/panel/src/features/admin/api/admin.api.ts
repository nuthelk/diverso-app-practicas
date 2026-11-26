import { supabase } from '@/shared/api/supabase';
import type { Agency, VerificationLog } from '@/features/agencies/model/agency';
import type { Settlement } from '@/features/settlements/model/settlements';

/* Dispersión de prueba -------------------------------------------- */

export async function allSettlements(): Promise<Settlement[]> {
  const { data, error } = await supabase
    .from('liquidaciones')
    .select('*, agencies(nombre)')
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  return (data ?? []) as Settlement[];
}

export async function generateSettlements(
  week: string,
): Promise<{ periodo_inicio: string; periodo_fin: string; liquidaciones: number; items: number }> {
  const { data, error } = await supabase.rpc('generar_liquidaciones', { p_semana: week });
  if (error) throw error;
  return data;
}

export async function generateAdvances(): Promise<{ liquidaciones: number; items: number }> {
  const { data, error } = await supabase.rpc('generar_anticipos');
  if (error) throw error;
  return data;
}

export async function executeSettlement(id: string): Promise<{ referencia_prueba: string }> {
  const { data, error } = await supabase.rpc('ejecutar_liquidacion', { p_id: id });
  if (error) throw error;
  return data;
}

export async function blockAdvance(agencyId: string, blocked: boolean): Promise<void> {
  const { error } = await supabase
    .from('agencies')
    .update({ anticipo_bloqueado: blocked })
    .eq('id', agencyId);
  if (error) throw error;
}

/* Verificación de agencias ---------------------------------------- */

export async function allAgencies(): Promise<Agency[]> {
  const { data, error } = await supabase
    .from('agencies')
    .select('*')
    .order('estado_verificacion')
    .order('created_at');
  if (error) throw error;
  return (data ?? []) as Agency[];
}

/** Aprueba la agencia con la vigencia de su RNT (el trigger registra quién y cuándo). */
export async function verifyAgency(agencyId: string, validUntil: string): Promise<void> {
  const { error } = await supabase
    .from('agencies')
    .update({ estado_verificacion: 'verificado', rnt_vigente_hasta: validUntil })
    .eq('id', agencyId);
  if (error) throw error;
}

/** Rechaza o revoca la verificación; el motivo es obligatorio y queda en el historial. */
export async function rejectAgency(agencyId: string, reason: string): Promise<void> {
  const { error } = await supabase
    .from('agencies')
    .update({ estado_verificacion: 'rechazado', motivo_rechazo: reason })
    .eq('id', agencyId);
  if (error) throw error;
}

/** Revalidación anual: registra la nueva vigencia del RNT. */
export async function updateValidity(agencyId: string, validUntil: string): Promise<void> {
  const { error } = await supabase
    .from('agencies')
    .update({ rnt_vigente_hasta: validUntil })
    .eq('id', agencyId);
  if (error) throw error;
}

export async function verificationHistory(agencyId: string): Promise<VerificationLog[]> {
  const { data, error } = await supabase
    .from('agency_verification_log')
    .select('*')
    .eq('agency_id', agencyId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as VerificationLog[];
}
