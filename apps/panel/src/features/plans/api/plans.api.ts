import { supabase } from '@/shared/api/supabase';
import type { Plan, PlanDraft } from '../model/plan';
import { draftToRow } from './plan-row';
import { withGeneratedPolicy } from '../model/policy';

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

export async function createPlan(agencyId: string, draft: PlanDraft): Promise<string> {
  const { data, error } = await supabase
    .from('plans')
    .insert({ ...draftToRow(withGeneratedPolicy(draft)), agency_id: agencyId })
    .select('id')
    .single();
  if (error) throw error;
  return (data as { id: string }).id;
}

export async function updatePlan(draft: PlanDraft): Promise<void> {
  const { error } = await supabase
    .from('plans')
    .update(draftToRow(withGeneratedPolicy(draft)))
    .eq('id', draft.id!);
  if (error) throw error;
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

export async function deletePlanDate(planDateId: string): Promise<void> {
  const { error } = await supabase.from('plan_dates').delete().eq('id', planDateId);
  if (error) throw error;
}
