import { supabase } from '@/shared/api/supabase';
import type { AgencyReview } from '../model/reviews';

/** Una página de las reseñas de los planes de la agencia, la más nueva primero: `limit` (el servidor topa en 50) a partir de `offset`. */
export async function agencyReviews({ limit, offset }: { limit: number; offset: number }): Promise<AgencyReview[]> {
  const { data, error } = await supabase.rpc('resenas_agencia', { p_limite: limit, p_desde: offset });
  if (error) throw error;
  return (data ?? []) as AgencyReview[];
}
