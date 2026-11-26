import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recorded, reset } from '@tests/fake-supabase';
import { agencyReviews } from '@/features/reviews/api/reviews.api';

vi.mock('@/shared/api/supabase', () => import('@tests/fake-supabase'));

beforeEach(reset);

describe('reseñas de la agencia', () => {
  it('pide la página a resenas_agencia con el límite y el desplazamiento, y devuelve sus filas', async () => {
    const row = {
      id: 'r-1',
      calificacion: 5,
      comentario: null,
      nombre_corto: 'Daniela C.',
      plan_titulo: 'Río Claro',
      created_at: '2026-11-01T10:00:00Z',
    };
    recorded.rpcResponse = { data: [row], error: null };
    expect(await agencyReviews({ limit: 20, offset: 40 })).toEqual([row]);
    expect(recorded.rpc).toEqual([['resenas_agencia', { p_limite: 20, p_desde: 40 }]]);
  });

  it('una respuesta vacía es una lista vacía y un error se propaga', async () => {
    expect(await agencyReviews({ limit: 20, offset: 0 })).toEqual([]);
    const error = { message: 'permission denied for function resenas_agencia' };
    recorded.rpcResponse = { data: null, error };
    await expect(agencyReviews({ limit: 20, offset: 0 })).rejects.toBe(error);
  });
});
