import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recorded, reset } from '@tests/fake-supabase';
import { emptyDraft } from '@/features/plans/model/plan';
import { updatePlan, createPlan } from '@/features/plans/api/plans.api';

vi.mock('@/shared/api/supabase', () => import('@tests/fake-supabase'));

beforeEach(reset);

const oldText = 'Cancelación gratis hasta 12 horas antes.';
const draft = {
  ...emptyDraft(),
  title: 'Guatapé',
  cancellationPolicy: oldText,
  freeCancellationHours: 48,
  partialRefundHours: 24,
  partialRefundPercent: 50,
  departureTime: '07:30',
};
const EXPECTED_TEXT =
  'Cancelación gratuita hasta 48 horas antes. Entre 48 y 24 horas: reembolso del 50 %. Menos de 24 horas: sin reembolso.';

describe('guardar un plan: texto y números van juntos', () => {
  it('crearPlan escribe el texto generado y las columnas numéricas en la misma fila', async () => {
    await createPlan('ag-1', draft);
    expect(recorded.table).toBe('plans');
    expect(recorded.insert).toMatchObject({
      agency_id: 'ag-1',
      politica_cancelacion: EXPECTED_TEXT,
      horas_cancelacion_gratuita: 48,
      horas_reembolso_parcial: 24,
      porcentaje_reembolso_parcial: 50,
      hora_salida: '07:30',
    });
  });

  it('actualizarPlan también: nunca guarda el texto viejo con números nuevos', async () => {
    await updatePlan({ ...draft, id: 'plan-9' });
    expect(recorded.update).toMatchObject({ politica_cancelacion: EXPECTED_TEXT, horas_cancelacion_gratuita: 48 });
    expect(recorded.update).not.toMatchObject({ politica_cancelacion: oldText });
    expect(recorded.eq).toEqual([['id', 'plan-9']]);
  });
});
