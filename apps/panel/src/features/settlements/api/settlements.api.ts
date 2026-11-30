import { supabase } from '@/shared/api/supabase';
import {
  normalizeAccount,
  type AccountType,
  type DocumentType,
  type PayoutAccount,
  type PayoutAccountSummary,
  type Settlement,
  type SettlementDetail,
} from '../model/settlements';

/** Liquidaciones y cuenta para dispersiones (modo prueba). */

/** Las columnas de `agency_payout_accounts` que edita la agencia. */
interface PayoutAccountRow {
  banco: string;
  tipo_cuenta: AccountType;
  numero_cuenta: string;
  titular: string;
  tipo_documento: DocumentType;
  numero_documento: string;
}

function accountFromRow(r: PayoutAccountRow): PayoutAccount {
  return {
    bank: r.banco,
    accountType: r.tipo_cuenta,
    accountNumber: r.numero_cuenta,
    holder: r.titular,
    documentType: r.tipo_documento,
    documentNumber: r.numero_documento,
  };
}

function accountToRow(a: PayoutAccount): PayoutAccountRow {
  return {
    banco: a.bank,
    tipo_cuenta: a.accountType,
    numero_cuenta: a.accountNumber,
    titular: a.holder,
    tipo_documento: a.documentType,
    numero_documento: a.documentNumber,
  };
}

export async function mySettlements(agencyId: string): Promise<Settlement[]> {
  const { data, error } = await supabase
    .from('liquidaciones')
    .select('*')
    .eq('agency_id', agencyId)
    .order('periodo_inicio', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Settlement[];
}

export async function settlementDetail(id: string): Promise<SettlementDetail | null> {
  const { data, error } = await supabase
    .from('liquidaciones')
    .select('*, liquidacion_items!liquidacion_items_liquidacion_id_fkey(*, bookings(codigo, pax, plan_dates(fecha, plans(titulo))))')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return (data as SettlementDetail | null) ?? null;
}

/** Cuenta completa: solo la dueña (formulario). En listas se usa payoutAccountSummaries. */
export async function myPayoutAccount(agencyId: string): Promise<PayoutAccount | null> {
  const { data, error } = await supabase
    .from('agency_payout_accounts')
    .select('banco, tipo_cuenta, numero_cuenta, titular, tipo_documento, numero_documento')
    .eq('agency_id', agencyId)
    .maybeSingle();
  if (error) throw error;
  return data ? accountFromRow(data as PayoutAccountRow) : null;
}

export async function savePayoutAccount(agencyId: string, account: PayoutAccount): Promise<void> {
  const { error } = await supabase
    .from('agency_payout_accounts')
    .upsert({ ...accountToRow(normalizeAccount(account)), agency_id: agencyId }, { onConflict: 'agency_id' });
  if (error) throw error;
}

/** Cuentas con solo los 4 últimos dígitos (la dueña ve la suya; el admin, todas). */
export async function payoutAccountSummaries(): Promise<PayoutAccountSummary[]> {
  const { data, error } = await supabase.from('cuentas_dispersion_resumen').select('*');
  if (error) throw error;
  return (data ?? []) as PayoutAccountSummary[];
}

export async function servicesRendered(agencyId: string): Promise<number> {
  const { data, error } = await supabase.rpc('servicios_prestados', { p_agency_id: agencyId });
  if (error) throw error;
  return Number(data ?? 0);
}
