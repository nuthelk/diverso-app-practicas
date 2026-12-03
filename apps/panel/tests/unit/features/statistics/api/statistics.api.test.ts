import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Las consultas que el panel le manda a Supabase (sin red) y la respuesta de cada tabla. */
const rec = vi.hoisted(() => ({
  calls: [] as [string, ...unknown[]][],
  responses: {} as Record<string, (ids: string[]) => { data: unknown; error: unknown }>,
}));

vi.mock('@/shared/api/supabase', () => ({
  supabase: {
    from: (table: string) => {
      rec.calls.push(['from', table]);
      return {
        select: (columns: string) => {
          rec.calls.push(['select', columns]);
          return {
            in: (column: string, ids: string[]) => {
              rec.calls.push(['in', column, ids]);
              return Promise.resolve(rec.responses[table]?.(ids) ?? { data: [], error: null });
            },
          };
        },
      };
    },
  },
}));
vi.mock('@/features/reviews/api/reviews.api', () => ({ agencyReviews: vi.fn() }));

import { agencyReviews } from '@/features/reviews/api/reviews.api';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import { bookingRefunds, cancellationOrigins, reviewsSince } from '@/features/statistics/api/statistics.api';

const reviewsMock = vi.mocked(agencyReviews);

beforeEach(() => {
  rec.calls = [];
  rec.responses = {};
  reviewsMock.mockReset();
});

const ids = (n: number) => Array.from({ length: n }, (_, i) => `b-${i}`);

describe('origen de las cancelaciones', () => {
  it('pide solo el id y el origen de esas reservas a bookings, y los pasa al modelo', async () => {
    rec.responses.bookings = () => ({
      data: [
        { id: 'b-1', cancelacion_origen: 'salida_cancelada' },
        { id: 'b-2', cancelacion_origen: null },
      ],
      error: null,
    });
    expect(await cancellationOrigins(['b-1', 'b-2'])).toEqual([
      { bookingId: 'b-1', origin: 'salida_cancelada' },
      { bookingId: 'b-2', origin: null },
    ]);
    expect(rec.calls).toEqual([
      ['from', 'bookings'],
      ['select', 'id, cancelacion_origen'],
      ['in', 'id', ['b-1', 'b-2']],
    ]);
  });

  it('sin reservas no consulta nada', async () => {
    expect(await cancellationOrigins([])).toEqual([]);
    expect(rec.calls).toEqual([]);
  });

  it('muchas reservas van de a 100 por consulta (la lista viaja en la URL)', async () => {
    rec.responses.bookings = (list) => ({ data: list.map((id) => ({ id, cancelacion_origen: null })), error: null });
    const result = await cancellationOrigins(ids(250));
    expect(rec.calls.filter(([m]) => m === 'in').map(([, , list]) => (list as string[]).length)).toEqual([100, 100, 50]);
    expect(result).toHaveLength(250);
  });

  it('propaga el error de la consulta', async () => {
    const error = { message: 'permission denied' };
    rec.responses.bookings = () => ({ data: null, error });
    await expect(cancellationOrigins(['b-1'])).rejects.toBe(error);
  });
});

describe('reembolsos de las reservas', () => {
  it('pide columnas explícitas (la columna raw no se concede) y pasa la fila al modelo', async () => {
    rec.responses.refunds = () => ({
      data: [
        {
          id: 'rf-1',
          booking_id: 'b-1',
          monto: '150000.00',
          porcentaje: 50,
          estado: 'aprobado',
          origen: 'cancelacion',
          simulado: true,
          created_at: '2026-11-02T10:00:00Z',
        },
      ],
      error: null,
    });
    expect(await bookingRefunds(['b-1'])).toEqual([
      {
        id: 'rf-1',
        bookingId: 'b-1',
        amount: 150000,
        percent: 50,
        status: 'aprobado',
        origin: 'cancelacion',
        simulated: true,
        createdAt: '2026-11-02T10:00:00Z',
      },
    ]);
    expect(rec.calls).toEqual([
      ['from', 'refunds'],
      ['select', 'id, booking_id, monto, porcentaje, estado, origen, simulado, created_at'],
      ['in', 'booking_id', ['b-1']],
    ]);
    expect(rec.calls.some(([m, c]) => m === 'select' && String(c).includes('*'))).toBe(false);
  });

  it('sin reservas no consulta; muchas van de a 100; el error se propaga', async () => {
    expect(await bookingRefunds([])).toEqual([]);
    expect(rec.calls).toEqual([]);
    await bookingRefunds(ids(101));
    expect(rec.calls.filter(([m]) => m === 'in')).toHaveLength(2);
    const error = { message: 'sin red' };
    rec.responses.refunds = () => ({ data: null, error });
    await expect(bookingRefunds(['b-1'])).rejects.toBe(error);
  });
});

describe('reseñas desde un día', () => {
  const review = (id: string, created_at: string): AgencyReview => ({
    id,
    calificacion: 5,
    comentario: null,
    nombre_corto: 'Ana M.',
    plan_titulo: 'Río Claro',
    created_at,
  });
  const page = (from: number, n: number, day: string) =>
    Array.from({ length: n }, (_, i) => review(`r-${from + i}`, `${day}T15:00:00Z`));

  it('pide páginas de 50 (la más nueva primero) hasta pasar ese día, y deja solo las de ese día en adelante (Bogotá)', async () => {
    reviewsMock
      .mockResolvedValueOnce(page(0, 50, '2026-11-20'))
      .mockResolvedValueOnce([...page(50, 48, '2026-06-01'), review('r-98', '2026-06-01T04:00:00Z'), review('r-99', '2026-05-30T15:00:00Z')])
      .mockResolvedValueOnce(page(100, 50, '2026-05-01'));
    const list = await reviewsSince('2026-06-01');
    expect(reviewsMock.mock.calls).toEqual([[{ limit: 50, offset: 0 }], [{ limit: 50, offset: 50 }]]);
    // r-98 se escribió el 31 de mayo a las 23:00 en Bogotá: queda fuera.
    expect(list.map((r) => r.id)).toEqual([...page(0, 50, '').map((r) => r.id), ...page(50, 48, '').map((r) => r.id)]);
  });

  it('una página corta es la última', async () => {
    reviewsMock.mockResolvedValueOnce(page(0, 3, '2026-11-20'));
    expect(await reviewsSince('2026-01-01')).toHaveLength(3);
    expect(reviewsMock).toHaveBeenCalledTimes(1);
  });

  it('el error de una página se propaga', async () => {
    reviewsMock.mockRejectedValueOnce(new Error('sin red'));
    await expect(reviewsSince('2026-01-01')).rejects.toThrow('sin red');
  });
});
