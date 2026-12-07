import { afterEach, describe, expect, it, vi } from 'vitest';
import { agency, plan } from '@tests/fixtures';

const rpc = vi.fn();
vi.mock('@/shared/api/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args) } }));
vi.mock('@/features/agencies/api/agencies.api', () => ({ myAgency: vi.fn() }));
vi.mock('@/features/plans/api/plans.api', () => ({ agencyPlan: vi.fn() }));

import { myAgency } from '@/features/agencies/api/agencies.api';
import { agencyPlan } from '@/features/plans/api/plans.api';
import { planInsights } from '@/features/plan-insights/api/plan-insights.api';

const myAgencyMock = vi.mocked(myAgency);
const agencyPlanMock = vi.mocked(agencyPlan);

afterEach(() => vi.resetAllMocks());

const buyerRow = {
  booking_id: 'b-1',
  codigo: 'DV-1',
  plan_date_id: 'f-1',
  fecha: '2026-12-11',
  nombre_corto: 'Laura V.',
  pax: 2,
  monto_total: 100000,
  comision: 12000,
  saldo_agencia: 88000,
  estado: 'confirmada',
  metodo: 'tarjeta',
  created_at: '2026-11-20T15:00:00Z',
  datos_disponibles: true,
};

describe('lo que necesita la página de un plan', () => {
  it('trae el plan de la agencia, sus compradores y su última reseña', async () => {
    const p = { ...plan('Comuna 13', []), id: 'p-1' };
    myAgencyMock.mockResolvedValue(agency({ id: 'ag-1' }));
    agencyPlanMock.mockResolvedValue(p);
    rpc.mockImplementation((name: string) =>
      Promise.resolve({
        data: name === 'compradores_plan' ? [buyerRow] : [{ id: 'r-1', calificacion: 4, comentario: null, nombre_corto: 'Ana M.', plan_titulo: 'Comuna 13', created_at: '2026-11-02T10:00:00Z' }],
        error: null,
      }),
    );
    const result = await planInsights('p-1');
    expect(agencyPlanMock).toHaveBeenCalledWith('ag-1', 'p-1');
    expect(result?.plan).toBe(p);
    expect(result?.buyers.map((b) => b.bookingId)).toEqual(['b-1']);
    expect(result?.review?.id).toBe('r-1');
  });

  it('sin agencia o con un plan que no es suyo devuelve null sin pedir compradores', async () => {
    myAgencyMock.mockResolvedValue(null);
    expect(await planInsights('p-1')).toBeNull();
    myAgencyMock.mockResolvedValue(agency());
    agencyPlanMock.mockResolvedValue(null);
    expect(await planInsights('p-1')).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});
