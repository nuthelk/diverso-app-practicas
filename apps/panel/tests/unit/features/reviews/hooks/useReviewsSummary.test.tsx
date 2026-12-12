import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

vi.mock('@/features/reviews/api/summary.api', () => ({ myReviewsSummary: vi.fn() }));

import { myReviewsSummary } from '@/features/reviews/api/summary.api';
import { useReviewsSummary } from '@/features/reviews/hooks/useReviewsSummary';
import { notifyReviewChange } from '@/features/reviews/model/review-changes';
import type { ReviewsSummary } from '@/features/reviews/model/summary';

const read = vi.mocked(myReviewsSummary);

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const summary = (unanswered: number): ReviewsSummary => ({
  total: 10,
  average: 4.5,
  distribution: [],
  plans: [],
  reviews: 10,
  unanswered,
});

describe('useReviewsSummary', () => {
  it('carga la calificación general y deja de cargar', async () => {
    read.mockResolvedValue(summary(3));
    const { result } = renderHook(() => useReviewsSummary());
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.summary?.unanswered).toBe(3);
    expect(result.current.error).toBe('');
  });

  it('si falla dice el error y «reload» vuelve a pedirla', async () => {
    read.mockRejectedValueOnce(new Error('sin red'));
    const { result } = renderHook(() => useReviewsSummary());
    await waitFor(() => expect(result.current.error).not.toBe(''));
    expect(result.current.summary).toBeNull();

    read.mockResolvedValue(summary(1));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.summary?.unanswered).toBe(1));
    expect(result.current.error).toBe('');
  });

  it('cuando se publica una respuesta se vuelve a leer, sin volver a mostrar la carga', async () => {
    read.mockResolvedValue(summary(3));
    const { result } = renderHook(() => useReviewsSummary());
    await waitFor(() => expect(result.current.summary?.unanswered).toBe(3));

    read.mockResolvedValue(summary(2));
    act(() => notifyReviewChange());
    expect(result.current.loading).toBe(false);
    await waitFor(() => expect(result.current.summary?.unanswered).toBe(2));
  });

  it('si la lectura en silencio falla, se queda con lo que tenía', async () => {
    read.mockResolvedValueOnce(summary(3));
    const { result } = renderHook(() => useReviewsSummary());
    await waitFor(() => expect(result.current.summary?.unanswered).toBe(3));

    read.mockRejectedValueOnce(new Error('sin red'));
    act(() => notifyReviewChange());
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    expect(result.current.summary?.unanswered).toBe(3);
    expect(result.current.error).toBe('');
  });
});
