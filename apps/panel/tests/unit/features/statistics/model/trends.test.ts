import { describe, expect, it } from 'vitest';
import { plan, planDate, sale } from '@tests/fixtures';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import { revenueBuckets } from '@/features/statistics/model/revenue';
import { figureTrends } from '@/features/statistics/model/trends';

const PERIOD = { from: '2026-06-01', to: '2026-08-31' };

const review = (id: string, calificacion: number, created_at: string): AgencyReview => ({
  id,
  calificacion,
  comentario: null,
  nombre_corto: 'Ana M.',
  plan_titulo: 'Río Claro',
  created_at,
});

const paid = (booking_id: string, fecha: string, saldo_agencia: number, pax: number) =>
  sale({ booking_id, fecha, saldo_agencia, pax, monto_total: saldo_agencia, comision: 0 });

describe('líneas de tendencia de las cifras clave', () => {
  const buckets = revenueBuckets([paid('a', '2026-06-10', 500_000, 2), paid('b', '2026-08-02', 900_000, 4), paid('c', '2026-08-20', 100_000, 1)], PERIOD);
  const plans = [
    {
      ...plan('Río Claro', [
        planDate({ id: 'd1', fecha: '2026-06-12', cupo_total: 10, cupo_disponible: 5 }),
        planDate({ id: 'd2', fecha: '2026-08-12', cupo_total: 10, cupo_disponible: 1 }),
        planDate({ id: 'd3', fecha: '2026-08-13', cupo_total: 10, cupo_disponible: 3, cancelada_at: '2026-08-01T10:00:00Z' }),
      ]),
      id: 'rio',
    },
  ];
  const reviews = [
    review('r1', 5, '2026-06-20T15:00:00Z'),
    review('r2', 3, '2026-06-21T15:00:00Z'),
    review('r3', 5, '2026-08-05T15:00:00Z'),
    review('r4', 5, '2026-05-30T15:00:00Z'),
  ];

  it('ingresos netos, reservas y viajeros: un punto por tramo del gráfico, en orden', () => {
    const trends = figureTrends(buckets, plans, reviews);
    expect(trends.net).toEqual([500_000, 0, 1_000_000]);
    expect(trends.bookings).toEqual([1, 0, 2]);
    expect(trends.travelers).toEqual([2, 0, 5]);
  });

  it('ocupación: la de cada tramo con salidas vigentes (sin las canceladas); un tramo sin salidas no pone punto', () => {
    expect(figureTrends(buckets, plans, reviews).occupancy).toEqual([0.5, 0.9]);
  });

  it('calificación: el promedio de las reseñas escritas en cada tramo, sin los tramos sin reseñas ni las de fuera del período', () => {
    expect(figureTrends(buckets, plans, reviews).rating).toEqual([4, 5]);
  });

  it('sin salidas ni reseñas, esas dos líneas quedan vacías (la cifra no dibuja tendencia)', () => {
    const trends = figureTrends(buckets, [], []);
    expect(trends.occupancy).toEqual([]);
    expect(trends.rating).toEqual([]);
  });
});
