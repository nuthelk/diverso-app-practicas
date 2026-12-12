import { supabase } from '@/shared/api/supabase';
import type { AdvancePayment } from '../model/admin';

/**
 * Los anticipos que el administrador ya dispersó (de prueba) a cada agencia: las liquidaciones de tipo `anticipo` en
 * estado `pagada_prueba`. Es una lectura que el admin ya tenía sobre `liquidaciones`; aquí, y solo aquí, se traducen sus
 * columnas al modelo. PostgREST corta cada respuesta en 1000 filas: se pide de a páginas, en un orden fijo, hasta que
 * una llega corta.
 */

interface AdvanceRow {
  agency_id: string;
  monto_a_pagar: number;
}

const PAGE_SIZE = 1000;

export async function paidAdvances(): Promise<AdvancePayment[]> {
  const payments: AdvancePayment[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('liquidaciones')
      .select('agency_id, monto_a_pagar')
      .eq('tipo', 'anticipo')
      .eq('estado', 'pagada_prueba')
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = (data ?? []) as AdvanceRow[];
    payments.push(...rows.map((row) => ({ agencyId: row.agency_id, amount: Number(row.monto_a_pagar) })));
    if (rows.length < PAGE_SIZE) return payments;
  }
}
