import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

vi.mock('@/features/reviews/api/summary.api', () => ({ agencyReviewCounts: vi.fn(), reviewsSummary: vi.fn() }));

import { agencyReviewCounts } from '@/features/reviews/api/summary.api';
import { useUnansweredReviews } from '@/features/reviews/hooks/useUnansweredReviews';
import { notifyReviewChange } from '@/features/reviews/model/review-changes';

const counts = vi.mocked(agencyReviewCounts);

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const plans = (count: number) => [{ title: 'Guatapé', average: 5, count }];

describe('useUnansweredReviews', () => {
  it('sin agencia no pide nada y vale cero', () => {
    const { result } = renderHook(() => useUnansweredReviews(undefined, '/'));
    expect(result.current).toBe(0);
    expect(counts).not.toHaveBeenCalled();
  });

  it('son las reseñas menos las respuestas de la agencia', async () => {
    counts.mockResolvedValue({ plans: plans(10), replies: 7 });
    const { result } = renderHook(() => useUnansweredReviews('ag-1', '/'));
    await waitFor(() => expect(result.current).toBe(3));
    expect(counts).toHaveBeenCalledWith('ag-1');
  });

  it('se vuelve a leer al navegar y cuando se publica una respuesta', async () => {
    counts.mockResolvedValue({ plans: plans(10), replies: 7 });
    const { result, rerender } = renderHook(({ path }) => useUnansweredReviews('ag-1', path), { initialProps: { path: '/' } });
    await waitFor(() => expect(result.current).toBe(3));

    counts.mockResolvedValue({ plans: plans(10), replies: 8 });
    rerender({ path: '/resenas' });
    await waitFor(() => expect(result.current).toBe(2));

    counts.mockResolvedValue({ plans: plans(10), replies: 9 });
    act(() => notifyReviewChange());
    await waitFor(() => expect(result.current).toBe(1));
  });

  it('si la lectura falla se queda con el número anterior', async () => {
    counts.mockResolvedValueOnce({ plans: plans(4), replies: 1 });
    const { result, rerender } = renderHook(({ path }) => useUnansweredReviews('ag-1', path), { initialProps: { path: '/' } });
    await waitFor(() => expect(result.current).toBe(3));
    counts.mockRejectedValueOnce(new Error('sin red'));
    rerender({ path: '/ventas' });
    await waitFor(() => expect(counts).toHaveBeenCalledTimes(2));
    expect(result.current).toBe(3);
  });
});
