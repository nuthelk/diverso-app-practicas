import { describe, expect, it } from 'vitest';
import {
  countsByFilter,
  filterDepartures,
  initialFilter,
  agencyDepartures,
  periodDepartures,
  showingText,
  departuresTotals,
  DEPARTURES_PER_PAGE,
  type Departure,
} from '@/features/overview/model/departures';
import { dayPeriod, rangePeriod } from '@/features/overview/model/period';
import { planDate, plan, sale } from '@tests/fixtures';

/** Martes 3-nov-2026, 12:00 en Bogotá. */
const TUESDAY = new Date(Date.UTC(2026, 10, 3, 17, 0, 0));

const rio = {
  ...plan('Río Claro', [
    planDate({ id: 'rc3', fecha: '2026-11-03', cupo_total: 24, cupo_disponible: 20 }), // hoy 06:30: ya salió
    planDate({ id: 'rc5', fecha: '2026-11-05', cupo_total: 24, cupo_disponible: 19 }),
    planDate({ id: 'rc11', fecha: '2026-11-11', cupo_total: 24, cupo_disponible: 24 }),
  ]),
  id: 'rc',
  hora_salida: '06:30:00',
};
const san = {
  ...plan('San Rafael', [planDate({ id: 'sr5', fecha: '2026-11-05', cupo_total: 24, cupo_disponible: 22 })]),
  id: 'sr',
  hora_salida: '06:00:00',
};

describe('salidasDeAgencia', () => {
  const departures = agencyDepartures([rio, san], TUESDAY);

  it('todas las salidas por fecha y hora, con lo reservado, lo libre y el porcentaje', () => {
    expect(departures.map((s) => [s.id, s.date, s.time])).toEqual([
      ['rc3', '2026-11-03', '06:30'],
      ['sr5', '2026-11-05', '06:00'],
      ['rc5', '2026-11-05', '06:30'],
      ['rc11', '2026-11-11', '06:30'],
    ]);
    expect(departures.find((s) => s.id === 'rc5')).toMatchObject({
      planId: 'rc',
      title: 'Río Claro',
      place: 'Antioquia', // el destino del plan
      booked: 5,
      total: 24,
      free: 19,
      percent: 21,
      pending: 0,
      sold: 0,
    });
  });

  it('marca la de hoy y las que ya partieron (hora de Bogotá)', () => {
    expect(departures.filter((s) => s.today).map((s) => s.id)).toEqual(['rc3']);
    expect(departures.filter((s) => s.departed).map((s) => s.id)).toEqual(['rc3']);
  });

  it('un borrador solo aparece si ya tiene personas reservadas; el cupo se acota entre 0 y el total', () => {
    const draft = {
      ...plan('Borrador', [
        planDate({ id: 'b1', fecha: '2026-11-09', cupo_total: 10, cupo_disponible: 10 }),
        planDate({ id: 'b2', fecha: '2026-11-10', cupo_total: 10, cupo_disponible: 7 }),
        planDate({ id: 'b3', fecha: '2026-11-12', cupo_total: 10, cupo_disponible: -3 }),
      ]),
      estado: 'borrador' as const,
    };
    const list = agencyDepartures([draft], TUESDAY);
    expect(list.map((s) => [s.id, s.booked])).toEqual([
      ['b2', 3],
      ['b3', 10],
    ]);
  });

  it('el «hoy» es el día de Bogotá aunque el navegador vaya adelantado', () => {
    const night = new Date(Date.UTC(2026, 10, 6, 3, 0, 0)); // 5-nov 22:00 en Bogotá
    expect(agencyDepartures([rio, san], night).filter((s) => s.today).map((s) => s.id)).toEqual(['sr5', 'rc5']);
  });
});

describe('salidasDelPeriodo', () => {
  const all = agencyDepartures([rio, san], TUESDAY);
  const sales = [
    sale({ booking_id: 'a', plan_titulo: 'Río Claro', fecha: '2026-11-05', pax: 2, monto_total: 400000 }),
    sale({ booking_id: 'b', plan_titulo: 'Río Claro', fecha: '2026-11-05', pax: 3, monto_total: 600000, booking_estado: 'pendiente_pago' }),
    sale({ booking_id: 'c', plan_titulo: 'Río Claro', fecha: '2026-11-05', pax: 1, monto_total: 100000, booking_estado: 'cancelada' }),
    sale({ booking_id: 'd', plan_titulo: 'Río Claro', fecha: '2026-11-05', pax: 1, monto_total: 150000, booking_estado: 'completada' }),
    sale({ booking_id: 'e', plan_titulo: 'San Rafael', fecha: '2026-11-05', pax: 2, monto_total: 300000 }),
  ];

  it('deja las salidas del período, extremos incluidos', () => {
    expect(periodDepartures(all, [], dayPeriod('2026-11-05')).map((s) => s.id)).toEqual(['sr5', 'rc5']);
    expect(periodDepartures(all, [], rangePeriod('2026-11-03', '2026-11-05')).map((s) => s.id)).toEqual(['rc3', 'sr5', 'rc5']);
    expect(periodDepartures(all, [], dayPeriod('2026-11-04'))).toEqual([]);
  });

  it('suma a cada salida lo vendido (pagado) y las personas pendientes de pago de su plan y su fecha', () => {
    const [san5, rio5] = periodDepartures(all, sales, dayPeriod('2026-11-05'));
    expect([rio5.id, rio5.pending, rio5.sold]).toEqual(['rc5', 3, 550000]); // pagado: confirmada + completada
    expect([san5.id, san5.pending, san5.sold]).toEqual(['sr5', 0, 300000]);
  });

  it('las ventas de otras fechas no se cuelan', () => {
    const others = [sale({ booking_id: 'z', plan_titulo: 'Río Claro', fecha: '2026-11-11', monto_total: 999 })];
    const [rio5] = periodDepartures(all, others, dayPeriod('2026-11-05')).filter((s) => s.id === 'rc5');
    expect([rio5.pending, rio5.sold]).toEqual([0, 0]);
  });

  it('no cambia las salidas de entrada', () => {
    periodDepartures(all, sales, dayPeriod('2026-11-05'));
    expect(all.every((s) => s.sold === 0 && s.pending === 0)).toBe(true);
  });
});

describe('qué salidas ver', () => {
  const all = agencyDepartures([rio, san], TUESDAY);

  it('próximas (aún no parten), ya salieron o todas', () => {
    expect(filterDepartures(all, 'upcoming').map((s) => s.id)).toEqual(['sr5', 'rc5', 'rc11']);
    expect(filterDepartures(all, 'past').map((s) => s.id)).toEqual(['rc3']);
    expect(filterDepartures(all, 'all')).toHaveLength(4);
  });

  it('cuenta cuántas tiene cada filtro', () => {
    expect(countsByFilter(all)).toEqual({ upcoming: 3, past: 1, all: 4 });
    expect(countsByFilter([])).toEqual({ upcoming: 0, past: 0, all: 0 });
  });

  it('al elegir un período arranca en «próximas»; si no queda ninguna, en «ya salieron»', () => {
    expect(initialFilter(all)).toBe('upcoming');
    expect(initialFilter(all.filter((s) => s.departed))).toBe('past');
    expect(initialFilter([])).toBe('upcoming');
  });
});

describe('totales y «mostrando»', () => {
  const list = [
    { booked: 5, pending: 2, sold: 300000 },
    { booked: 7, pending: 0, sold: 120000 },
  ] as Departure[];

  it('totalesDeSalidas: salidas, viajeros, pendientes y vendido', () => {
    expect(departuresTotals(list)).toEqual({ departures: 2, travelers: 12, pending: 2, sold: 420000 });
    expect(departuresTotals([])).toEqual({ departures: 0, travelers: 0, pending: 0, sold: 0 });
  });

  it('el pie de la tarjeta dice cuántas salidas se ven de cuántas hay, según el filtro', () => {
    expect(showingText('upcoming', 5, 14)).toBe('Próximas 5 de 14 salidas programadas');
    expect(showingText('upcoming', 1, 1)).toBe('Próxima 1 de 1 salida programada');
    expect(showingText('past', 5, 14)).toBe('Ya salieron 5 de 14 salidas');
    expect(showingText('past', 1, 1)).toBe('Ya salió 1 de 1 salida');
    expect(showingText('all', 5, 14)).toBe('Mostrando 5 de 14 salidas');
    expect(showingText('all', 1, 1)).toBe('Mostrando 1 de 1 salida');
    expect(showingText('upcoming', 0, 0)).toBe('');
  });

  it('se ven 5 salidas de golpe, como en el diseño', () => {
    expect(DEPARTURES_PER_PAGE).toBe(5);
  });
});

describe('salidas canceladas', () => {
  const cancelled = { cancelada_at: '2026-11-01T15:00:00+00:00', motivo_cancelacion: 'El río está crecido y no es seguro.' };
  const guatape = {
    ...plan('Guatapé', [
      planDate({ id: 'g7', fecha: '2026-11-07', cupo_total: 12, cupo_disponible: 12, ...cancelled }),
      planDate({ id: 'g14', fecha: '2026-11-14', cupo_total: 12, cupo_disponible: 9 }),
    ]),
    id: 'g',
  };

  it('se listan marcadas como canceladas; las demás no', () => {
    const list = agencyDepartures([guatape, rio], TUESDAY);
    expect(list.filter((s) => s.cancelled).map((s) => s.id)).toEqual(['g7']);
    expect(list.find((s) => s.id === 'g14')!.cancelled).toBe(false);
  });

  it('los totales de la tabla no las cuentan', () => {
    const list = agencyDepartures([guatape], TUESDAY);
    expect(departuresTotals(list)).toEqual({ departures: 1, travelers: 3, pending: 0, sold: 0 });
  });
});
