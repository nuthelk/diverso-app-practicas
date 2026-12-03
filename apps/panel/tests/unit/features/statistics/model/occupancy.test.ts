import { describe, expect, it } from 'vitest';
import { plan, planDate } from '@tests/fixtures';
import { cancelledDepartures, occupancyByPlan, totalOccupancy } from '@/features/statistics/model/occupancy';

const NOVEMBER = { from: '2026-11-01', to: '2026-11-30' };

const rio = {
  ...plan('Río Claro', [
    planDate({ id: 'r1', fecha: '2026-11-05', cupo_total: 20, cupo_disponible: 5 }),
    planDate({ id: 'r2', fecha: '2026-11-20', cupo_total: 20, cupo_disponible: 11 }),
    // cancelada: no ofrece cupos
    planDate({ id: 'r3', fecha: '2026-11-25', cupo_total: 20, cupo_disponible: 20, cancelada_at: '2026-11-10T10:00:00Z' }),
    // fuera del período
    planDate({ id: 'r4', fecha: '2026-12-01', cupo_total: 20, cupo_disponible: 0 }),
  ]),
  id: 'rio',
};
const guatape = { ...plan('Guatapé', [planDate({ id: 'g1', fecha: '2026-11-30', cupo_total: 10, cupo_disponible: 8 })]), id: 'gua' };
const empty = { ...plan('Santa Fe', [planDate({ id: 's1', fecha: '2026-10-30', cupo_total: 10, cupo_disponible: 0 })]), id: 'sfe' };

describe('ocupación del período', () => {
  it('cupos tomados sobre cupos ofrecidos de las salidas no canceladas cuyo día cae en el período', () => {
    // Río: 15 + 9 de 40; Guatapé: 2 de 10.
    expect(totalOccupancy([rio, guatape, empty], NOVEMBER)).toEqual({ taken: 26, offered: 50, departures: 3, rate: 0.52 });
  });

  it('sin salidas en el período: sin tasa (no divide por cero)', () => {
    expect(totalOccupancy([empty], NOVEMBER)).toEqual({ taken: 0, offered: 0, departures: 0, rate: null });
    expect(totalOccupancy([], NOVEMBER).rate).toBeNull();
  });
});

describe('ocupación por plan', () => {
  it('de mayor a menor; los planes sin salidas en el período no aparecen', () => {
    expect(occupancyByPlan([guatape, rio, empty], NOVEMBER)).toEqual([
      { planId: 'rio', title: 'Río Claro', taken: 24, offered: 40, departures: 2, rate: 0.6 },
      { planId: 'gua', title: 'Guatapé', taken: 2, offered: 10, departures: 1, rate: 0.2 },
    ]);
  });

  it('a igual ocupación, por nombre', () => {
    const a = { ...plan('B', [planDate({ fecha: '2026-11-02', cupo_total: 10, cupo_disponible: 5 })]), id: 'b' };
    const b = { ...plan('A', [planDate({ fecha: '2026-11-03', cupo_total: 4, cupo_disponible: 2 })]), id: 'a' };
    expect(occupancyByPlan([a, b], NOVEMBER).map((p) => p.title)).toEqual(['A', 'B']);
  });
});

describe('salidas canceladas del período', () => {
  it('el plan y el día de cada salida cancelada, por fecha', () => {
    const other = {
      ...plan('Guatapé', [planDate({ id: 'g0', fecha: '2026-11-02', cancelada_at: '2026-11-01T10:00:00Z', motivo_cancelacion: 'Lluvias fuertes en la vía' })]),
      id: 'gua',
    };
    expect(cancelledDepartures([rio, other, empty], NOVEMBER)).toEqual([
      { planTitle: 'Guatapé', date: '2026-11-02' },
      { planTitle: 'Río Claro', date: '2026-11-25' },
    ]);
  });
});
