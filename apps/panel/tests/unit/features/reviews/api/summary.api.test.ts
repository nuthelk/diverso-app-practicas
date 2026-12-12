import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Lo que el panel le manda a Supabase (sin red) y lo que responde. */
const rec = vi.hoisted(() => ({
  calls: [] as [string, ...unknown[]][],
  plans: { data: [] as unknown, error: null as unknown },
  replies: { count: 0 as number | null, error: null as unknown },
  distribution: { data: [] as unknown, error: null as unknown },
}));

vi.mock('@/shared/api/supabase', () => ({
  supabase: {
    from: (table: string) => {
      rec.calls.push(['from', table]);
      if (table === 'plans') {
        const chain = {
          select: (columns: string) => (rec.calls.push(['select', columns]), chain),
          eq: (column: string, value: unknown) => (rec.calls.push(['eq', column, value]), chain),
          gt: (column: string, value: unknown) => (rec.calls.push(['gt', column, value]), chain),
          order: (column: string) => (rec.calls.push(['order', column]), Promise.resolve(rec.plans)),
        };
        return chain;
      }
      return {
        select: (columns: string, options: unknown) => {
          rec.calls.push(['select', columns, options]);
          return {
            eq: (column: string, value: unknown) => {
              rec.calls.push(['eq', column, value]);
              return Promise.resolve(rec.replies);
            },
          };
        },
      };
    },
    rpc: (name: string, args: unknown) => {
      rec.calls.push(['rpc', name, args]);
      return Promise.resolve(rec.distribution);
    },
  },
}));

vi.mock('@/features/agencies/api/agencies.api', () => ({ myAgency: vi.fn() }));

import { myAgency } from '@/features/agencies/api/agencies.api';
import { agency } from '@tests/fixtures';
import { agencyReviewCounts, myReviewsSummary, reviewsSummary } from '@/features/reviews/api/summary.api';

beforeEach(() => {
  rec.calls = [];
  rec.plans = { data: [], error: null };
  rec.replies = { count: 0, error: null };
  rec.distribution = { data: [], error: null };
});

const planRow = (titulo: string, rating: number, count: number) => ({ titulo, rating_promedio: rating, reviews_count: count });

describe('agencyReviewCounts', () => {
  it('lee solo los planes de la agencia con reseñas y cuenta sus respuestas', async () => {
    rec.plans = { data: [planRow('Guatapé', 4.9, 3), planRow('Río Claro', 4.5, 2)], error: null };
    rec.replies = { count: 2, error: null };

    const counts = await agencyReviewCounts('ag-1');

    expect(counts).toEqual({
      plans: [
        { title: 'Guatapé', average: 4.9, count: 3 },
        { title: 'Río Claro', average: 4.5, count: 2 },
      ],
      replies: 2,
    });
    expect(rec.calls).toContainEqual(['from', 'plans']);
    expect(rec.calls).toContainEqual(['eq', 'agency_id', 'ag-1']);
    expect(rec.calls).toContainEqual(['gt', 'reviews_count', 0]);
    expect(rec.calls).toContainEqual(['from', 'review_replies']);
    expect(rec.calls).toContainEqual(['select', 'review_id', { count: 'exact', head: true }]);
    expect(rec.calls.filter((c) => c[0] === 'eq' && c[1] === 'agency_id')).toHaveLength(2);
  });

  it('un conteo vacío es cero', async () => {
    rec.replies = { count: null, error: null };
    expect((await agencyReviewCounts('ag-1')).replies).toBe(0);
  });

  it('si falla la lectura de planes o de respuestas, el error sube', async () => {
    rec.plans = { data: null, error: new Error('sin red') };
    await expect(agencyReviewCounts('ag-1')).rejects.toThrow('sin red');
    rec.plans = { data: [], error: null };
    rec.replies = { count: null, error: new Error('sin respuestas') };
    await expect(agencyReviewCounts('ag-1')).rejects.toThrow('sin respuestas');
  });
});

describe('reviewsSummary', () => {
  it('arma la calificación general con la distribución del servidor y lo que falta por responder', async () => {
    rec.distribution = {
      data: [
        { calificacion: 5, total: 4 },
        { calificacion: 4, total: 1 },
        { calificacion: 3, total: 0 },
        { calificacion: 2, total: 0 },
        { calificacion: 1, total: 0 },
      ],
      error: null,
    };
    rec.plans = { data: [planRow('Guatapé', 4.8, 5)], error: null };
    rec.replies = { count: 3, error: null };

    const summary = await reviewsSummary('ag-1');

    expect(rec.calls).toContainEqual(['rpc', 'distribucion_resenas_agencia', { p_agency_id: 'ag-1' }]);
    expect(summary.total).toBe(5);
    expect(summary.average).toBeCloseTo(4.8, 6);
    expect(summary.distribution).toEqual([
      { stars: 5, count: 4 },
      { stars: 4, count: 1 },
      { stars: 3, count: 0 },
      { stars: 2, count: 0 },
      { stars: 1, count: 0 },
    ]);
    expect(summary.plans).toEqual([{ title: 'Guatapé', average: 4.8, count: 5 }]);
    expect(summary.reviews).toBe(5);
    expect(summary.unanswered).toBe(2);
  });

  it('si falla la distribución, el error sube', async () => {
    rec.distribution = { data: null, error: new Error('sin distribución') };
    await expect(reviewsSummary('ag-1')).rejects.toThrow('sin distribución');
  });
});

describe('myReviewsSummary', () => {
  it('lee el resumen de la agencia de la cuenta', async () => {
    vi.mocked(myAgency).mockResolvedValue(agency({ id: 'ag-9' }));
    rec.plans = { data: [planRow('Guatapé', 4.8, 5)], error: null };
    rec.replies = { count: 1, error: null };
    rec.distribution = { data: [{ calificacion: 5, total: 5 }], error: null };

    const summary = await myReviewsSummary();

    expect(rec.calls).toContainEqual(['rpc', 'distribucion_resenas_agencia', { p_agency_id: 'ag-9' }]);
    expect(summary?.unanswered).toBe(4);
  });

  it('sin agencia no hay resumen y no se lee nada', async () => {
    vi.mocked(myAgency).mockResolvedValue(null);
    expect(await myReviewsSummary()).toBeNull();
    expect(rec.calls).toEqual([]);
  });
});
