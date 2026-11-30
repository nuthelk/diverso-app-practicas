import { describe, expect, it } from 'vitest';
import { yourPlans } from '@/features/overview/model/your-plans';
import type { Departure } from '@/features/overview/model/departures';

let n = 0;
const departure = (planId: string, title: string, booked: number, total = 24, cancelled = false): Departure => ({
  id: `s${n++}`,
  planId,
  date: '2026-11-05',
  time: '06:30',
  title,
  booked,
  total,
  free: total - booked,
  percent: Math.round((booked / total) * 100),
  departed: false,
  today: false,
  pending: 0,
  sold: 0,
  cancelled,
});

describe('tusPlanes · viajeros por plan en el período', () => {
  it('por plan: viajeros, salidas y ocupación de sus cupos, el que más viajeros tiene primero', () => {
    const plans = yourPlans([
      departure('sr', 'San Rafael', 2),
      departure('rc', 'Río Claro', 5),
      departure('rc', 'Río Claro', 3),
      departure('rc', 'Río Claro', 4),
      departure('sr', 'San Rafael', 5),
    ]);
    expect(plans.map((p) => [p.id, p.title, p.pax, p.departures, p.occupancy])).toEqual([
      ['rc', 'Río Claro', 12, 3, 17], // 12 de 72 cupos
      ['sr', 'San Rafael', 7, 2, 15], // 7 de 48
    ]);
  });

  it('el ancho de la barra es relativo al plan con más viajeros', () => {
    const plans = yourPlans([departure('a', 'A', 12), departure('b', 'B', 6), departure('c', 'C', 0)]);
    expect(plans.map((p) => [p.title, p.width])).toEqual([
      ['A', 100],
      ['B', 50],
      ['C', 0],
    ]);
  });

  it('un plan con salidas pero sin viajeros aparece con ceros; nadie divide por cero', () => {
    expect(yourPlans([departure('a', 'A', 0)])).toEqual([
      { id: 'a', title: 'A', pax: 0, departures: 1, spots: 24, occupancy: 0, width: 0 },
    ]);
    expect(yourPlans([departure('a', 'A', 0, 0)])[0]).toMatchObject({ spots: 0, occupancy: 0 });
  });

  it('con igual número de viajeros ordena por título', () => {
    expect(yourPlans([departure('b', 'Bahía', 4), departure('a', 'Alto', 4)]).map((p) => p.title)).toEqual(['Alto', 'Bahía']);
  });

  it('una salida cancelada no cuenta en las salidas ni en la ocupación del plan', () => {
    const plans = yourPlans([departure('rc', 'Río Claro', 6), departure('rc', 'Río Claro', 0, 24, true), departure('x', 'Solo cancelada', 0, 12, true)]);
    expect(plans).toEqual([{ id: 'rc', title: 'Río Claro', pax: 6, departures: 1, spots: 24, occupancy: 25, width: 100 }]);
  });

  it('sin salidas en el período no hay planes', () => {
    expect(yourPlans([])).toEqual([]);
  });
});
