import { describe, expect, it } from 'vitest';
import { agency, plan, planDate, sale } from '@tests/fixtures';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import { previousPeriod, type StatsPeriod } from '@/features/statistics/model/period';
import { statisticsView, type StatisticsData } from '@/features/statistics/model/statistics';

const PERIOD: StatsPeriod = { kind: 'months6', from: '2026-06-01', to: '2026-11-30' };

const review = (id: string, calificacion: number, created_at: string): AgencyReview => ({
  id,
  calificacion,
  comentario: null,
  nombre_corto: 'Ana M.',
  plan_titulo: 'Río Claro',
  created_at,
});

function data(partial: Partial<StatisticsData> = {}): StatisticsData {
  return {
    agency: agency({ nombre: 'EcoAndes Viajes', comision_pct: 12 }),
    period: PERIOD,
    previous: previousPeriod(PERIOD),
    sales: [],
    previousSales: [],
    plans: [],
    cancellations: [],
    refunds: [],
    reviews: [],
    ...partial,
  };
}

/** Como lo lee la persona. */
const plain = (s: string) => s.replace(/ /g, ' ');
const figure = (view: ReturnType<typeof statisticsView>, key: string) => {
  const f = view.figures.find((x) => x.key === key)!;
  return { label: f.label, value: plain(f.value), change: plain(f.change.text), trend: f.change.trend, sub: plain(f.sub) };
};

describe('las cinco cifras clave', () => {
  const view = statisticsView(
    data({
      sales: [
        sale({ booking_id: 'a', fecha: '2026-07-10', pax: 2, monto_total: 1_000_000, comision: 120_000, saldo_agencia: 880_000, created_at: '2026-06-30T15:00:00Z' }),
        sale({ booking_id: 'b', fecha: '2026-08-10', pax: 3, monto_total: 2_000_000, comision: 240_000, saldo_agencia: 1_760_000, created_at: '2026-08-01T15:00:00Z' }),
        sale({ booking_id: 'c', fecha: '2026-08-11', booking_estado: 'cancelada', saldo_agencia: 9_000_000 }),
      ],
      previousSales: [sale({ booking_id: 'z', fecha: '2026-01-10', pax: 4, monto_total: 2_000_000, comision: 240_000, saldo_agencia: 1_760_000 })],
      plans: [
        {
          ...plan('Río Claro', [
            planDate({ id: 'r1', fecha: '2026-07-10', cupo_total: 10, cupo_disponible: 4 }),
            planDate({ id: 'r0', fecha: '2026-02-10', cupo_total: 10, cupo_disponible: 5 }),
          ]),
          id: 'rio',
        },
      ],
      reviews: [review('a', 5, '2026-07-01T15:00:00Z'), review('b', 4, '2026-07-02T15:00:00Z'), review('c', 3, '2026-01-02T15:00:00Z')],
    }),
  );

  it('Ingresos netos, Reservas pagadas, Viajeros, Ocupación promedio y Calificación promedio, en ese orden', () => {
    expect(view.figures.map((f) => f.label)).toEqual([
      'Ingresos netos',
      'Reservas pagadas',
      'Viajeros',
      'Ocupación promedio',
      'Calificación promedio',
    ]);
  });

  it('ingresos netos: el saldo de la agencia, contra el período anterior, y lo que había antes', () => {
    expect(figure(view, 'net')).toEqual({
      label: 'Ingresos netos',
      value: '$2,6 M',
      change: '+50 %',
      trend: 'up',
      sub: 'antes $1,8 M',
    });
  });

  it('reservas pagadas y viajeros, contra el período anterior', () => {
    expect(figure(view, 'bookings')).toMatchObject({ value: '2', change: '+100 %', sub: 'antes 1' });
    expect(figure(view, 'travelers')).toMatchObject({ value: '5', change: '+25 %', sub: 'antes 4' });
  });

  it('ocupación en puntos, con los cupos tomados', () => {
    expect(figure(view, 'occupancy')).toMatchObject({ value: '60 %', change: '+10 pts', sub: 'antes 50 % · 6 de 10 cupos' });
  });

  it('calificación promedio con un decimal, contra la anterior y con cuántas reseñas es', () => {
    expect(figure(view, 'rating')).toMatchObject({ value: '4,5', change: '+1,5', trend: 'up', sub: 'antes 3,0 · 2 reseñas' });
  });

  it('cada cifra trae su línea de tendencia: un punto por mes del gráfico (ocupación y calificación, solo los meses con dato)', () => {
    const series = (key: string) => view.figures.find((f) => f.key === key)!.series;
    expect(series('net')).toEqual([0, 880_000, 1_760_000, 0, 0, 0]);
    expect(series('bookings')).toEqual([0, 1, 1, 0, 0, 0]);
    expect(series('travelers')).toEqual([0, 2, 3, 0, 0, 0]);
    expect(series('occupancy')).toEqual([0.6]);
    expect(series('rating')).toEqual([4.5]);
  });

  it('sin nada antes: «—» y lo que había (cero o sin dato)', () => {
    const fresh = statisticsView(data({ sales: [sale({ booking_id: 'a', fecha: '2026-07-10' })] }));
    expect(figure(fresh, 'net')).toMatchObject({ change: '—', trend: 'none', sub: 'antes $0' });
    expect(figure(fresh, 'occupancy')).toMatchObject({ value: '—', change: '—', sub: 'sin salidas antes' });
    expect(figure(fresh, 'rating')).toMatchObject({ value: '—', change: '—', sub: 'sin reseñas antes' });
  });
});

describe('el resto de la página', () => {
  it('la frase del período lleva el nombre de la agencia', () => {
    expect(statisticsView(data()).summary).toBe(
      'EcoAndes Viajes: viajes de junio a noviembre de 2026, comparados con los seis meses anteriores (dic 2025 – may 2026).',
    );
  });

  it('sin ventas, salidas ni reseñas en ninguno de los dos períodos, la página está vacía', () => {
    expect(statisticsView(data()).empty).toBe(true);
    expect(statisticsView(data({ previousSales: [sale({ booking_id: 'z', fecha: '2026-01-10' })] })).empty).toBe(false);
    expect(statisticsView(data({ reviews: [review('r', 5, '2026-07-01T15:00:00Z')] })).empty).toBe(false);
  });

  it('la línea del gráfico es el promedio por mes del período anterior', () => {
    const view = statisticsView(data({ previousSales: [sale({ booking_id: 'z', fecha: '2026-01-10', saldo_agencia: 6_000_000 })] }));
    expect(view.revenue.unit).toBe('month');
    expect(view.revenue.reference).toBe(1_000_000);
    expect(view.revenue.buckets).toHaveLength(6);
  });

  it('el tramo en curso del gráfico es el que contiene hoy; fuera del período no hay', () => {
    expect(statisticsView(data(), new Date('2026-08-20T15:00:00Z')).revenue.current).toBe(2);
    expect(statisticsView(data(), new Date('2026-12-20T15:00:00Z')).revenue.current).toBeNull();
  });

  it('calificaciones del período contra las del anterior, por el día de la reseña', () => {
    const view = statisticsView(
      data({
        reviews: [review('a', 5, '2026-07-01T15:00:00Z'), review('b', 4, '2026-07-02T15:00:00Z'), review('c', 3, '2026-01-02T15:00:00Z')],
      }),
    );
    expect(view.ratings.count).toBe(2);
    expect(view.ratings.average).toBe(4.5);
    expect(view.ratings.previousAverage).toBe(3);
    expect(plain(view.ratings.change.text)).toBe('+1,5');
  });

  it('cancelaciones: la tasa contra la anterior, en puntos; bajar es bueno', () => {
    const view = statisticsView(
      data({
        sales: [sale({ booking_id: 'a', fecha: '2026-07-10' }), sale({ booking_id: 'b', fecha: '2026-07-10', booking_estado: 'cancelada' })],
        previousSales: [sale({ booking_id: 'c', fecha: '2026-01-10' }), sale({ booking_id: 'd', fecha: '2026-01-10' })],
        cancellations: [{ bookingId: 'b', origin: null }],
      }),
    );
    expect(view.cancellations.rate).toBe(0.5);
    expect(view.cancellations.previousRate).toBe(0);
    expect(plain(view.cancellations.change.text)).toBe('+50 pts');
    expect(view.cancellations.byPlan).toEqual([{ title: 'Guatapé', count: 1 }]);
  });
});
