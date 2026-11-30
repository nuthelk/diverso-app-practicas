import { supabase } from '@/shared/api/supabase';
import { LEGAL_VERSION, type ConsentType } from '../model/legal';

/** Consentimientos (Ley 1581). */

export async function pendingConsents(): Promise<ConsentType[]> {
  const { data, error } = await supabase.rpc('consentimientos_pendientes');
  if (error) throw error;
  return (data ?? []) as ConsentType[];
}

export async function recordConsent(kind: ConsentType): Promise<void> {
  const { error } = await supabase.rpc('registrar_consentimiento', {
    p_tipo: kind,
    p_version: LEGAL_VERSION,
    p_origen: 'panel',
  });
  if (error) throw error;
}
