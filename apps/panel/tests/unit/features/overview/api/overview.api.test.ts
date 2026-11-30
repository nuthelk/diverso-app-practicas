import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recorded, reset } from '@tests/fake-supabase';
import { listAttendees, recentReviews } from '@/features/overview/api/overview.api';

vi.mock('@/shared/api/supabase', () => import('@tests/fake-supabase'));

beforeEach(reset);

describe('quiénes van', () => {
  it('pide las fechas a la función quienes_van y devuelve sus filas', async () => {
    const row = {
      plan_date_id: 'pd-1',
      booking_id: 'b-1',
      codigo: 'DV-1',
      nombre_corto: 'Laura V.',
      pax: 2,
      estado: 'confirmada',
    };
    recorded.rpcResponse = { data: [row], error: null };
    expect(await listAttendees(['pd-1', 'pd-2'])).toEqual([row]);
    expect(recorded.rpc).toEqual([['quienes_van', { p_plan_date_ids: ['pd-1', 'pd-2'] }]]);
  });

  it('sin fechas no llama al servidor', async () => {
    expect(await listAttendees([])).toEqual([]);
    expect(recorded.rpc).toEqual([]);
  });

  it('una respuesta vacía es una lista vacía y un error se propaga', async () => {
    expect(await listAttendees(['pd-1'])).toEqual([]);
    const error = { message: 'permission denied for function quienes_van' };
    recorded.rpcResponse = { data: null, error };
    await expect(listAttendees(['pd-1'])).rejects.toBe(error);
  });
});

describe('reseñas recientes', () => {
  it('pide 3 por defecto a resenas_recientes_agencia', async () => {
    const row = {
      calificacion: 5,
      comentario: null,
      nombre_corto: 'Daniela C.',
      plan_titulo: 'Río Claro',
      created_at: '2026-11-01T10:00:00Z',
    };
    recorded.rpcResponse = { data: [row], error: null };
    expect(await recentReviews()).toEqual([row]);
    expect(recorded.rpc).toEqual([['resenas_recientes_agencia', { p_limite: 3 }]]);
  });

  it('acepta otro límite y propaga el error', async () => {
    await recentReviews(10);
    expect(recorded.rpc).toEqual([['resenas_recientes_agencia', { p_limite: 10 }]]);
    const error = { message: 'boom' };
    recorded.rpcResponse = { data: null, error };
    await expect(recentReviews()).rejects.toBe(error);
  });
});
