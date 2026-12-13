import { describe, expect, it } from 'vitest';
import { plan, planBuyer, planDate, TODAY_BOGOTA } from '@tests/fixtures';
import { departureTimeText, pastDepartures, pastOccupancy, upcomingDepartures } from '@/features/plan-insights/model/departures';

const dates = [
  planDate({ fecha: '2026-09-01', cupo_total: 10, cupo_disponible: 5 }), // ya salió: 5 de 10
  planDate({ fecha: '2026-10-10', cupo_total: 10, cupo_disponible: 0 }), // ya salió: 10 de 10
  planDate({ fecha: '2026-10-12', cupo_total: 10, cupo_disponible: 2, cancelada_at: '2026-10-01T10:00:00Z' }), // cancelada
  planDate({ fecha: '2026-11-06', cupo_total: 13, cupo_disponible: 8 }), // próxima, con reservas
  planDate({ fecha: '2026-11-13', cupo_total: 12, cupo_disponible: 0 }), // próxima y llena
  planDate({ fecha: '2026-11-20', cupo_total: 12, cupo_disponible: 12 }), // próxima y libre
  planDate({ fecha: '2026-12-04', cupo_total: 12, cupo_disponible: 12, cancelada_at: '2026-10-20T10:00:00Z' }), // cancelada futura
];
const guatape = plan('Guatapé', dates);

describe('próximas salidas', () => {
  const buyers = [
    planBuyer({ bookingId: 'a', planDateId: 'fecha-2026-11-06', pax: 2 }),
    planBuyer({ bookingId: 'b', planDateId: 'fecha-2026-11-06', pax: 1, status: 'pendiente_pago', method: null }),
    planBuyer({ bookingId: 'c', planDateId: 'fecha-2026-11-06', pax: 2, status: 'cancelada', method: null }),
    planBuyer({ bookingId: 'd', planDateId: 'fecha-2026-11-13', pax: 4, status: 'pendiente_pago', method: null }),
    planBuyer({ bookingId: 'e', planDateId: 'fecha-2026-11-13', pax: 8 }),
  ];
  const departures = upcomingDepartures(guatape, buyers, TODAY_BOGOTA);

  it('son las que no han salido ni están canceladas, también las llenas, de la más cercana a la más lejana', () => {
    expect(departures.map((d) => d.date.fecha)).toEqual(['2026-11-06', '2026-11-13', '2026-11-20']);
  });

  it('cada una trae sus cupos: ocupados, confirmados, por pagar y libres', () => {
    expect(departures.map(({ reserved, paidSeats, pendingSeats, free }) => ({ reserved, paidSeats, pendingSeats, free }))).toEqual([
      { reserved: 5, paidSeats: 2, pendingSeats: 1, free: 8 },
      { reserved: 12, paidSeats: 8, pendingSeats: 4, free: 0 },
      { reserved: 0, paidSeats: 0, pendingSeats: 0, free: 12 },
    ]);
  });

  it('quiénes van: las reservas vivas de esa fecha, las pagadas primero; la cancelada no va', () => {
    expect(departures[0].buyers.map((b) => b.bookingId)).toEqual(['a', 'b']);
    expect(departures[1].buyers.map((b) => b.bookingId)).toEqual(['e', 'd']);
    expect(departures[2].buyers).toEqual([]);
  });
});

describe('salidas pasadas', () => {
  const buyers = [
    planBuyer({ bookingId: 'a', planDateId: 'fecha-2026-10-10', pax: 2, status: 'pendiente_pago', method: null }),
    planBuyer({ bookingId: 'b', planDateId: 'fecha-2026-10-10', pax: 6, status: 'completada' }),
    planBuyer({ bookingId: 'c', planDateId: 'fecha-2026-10-10', pax: 2, status: 'cancelada', method: null }),
    planBuyer({ bookingId: 'd', planDateId: 'fecha-2026-10-10', pax: 2 }),
    planBuyer({ bookingId: 'e', planDateId: 'fecha-2026-09-01', pax: 5, status: 'completada' }),
    planBuyer({ bookingId: 'f', planDateId: 'fecha-2026-10-12', pax: 3, status: 'cancelada', method: null }), // de la salida cancelada
    planBuyer({ bookingId: 'g', planDateId: 'fecha-2026-11-06', pax: 3 }), // de una próxima
  ];
  const departures = pastDepartures(guatape, buyers, TODAY_BOGOTA);

  it('son las que ya salieron y no se cancelaron, de la más reciente a la más vieja', () => {
    expect(departures.map((d) => d.date.fecha)).toEqual(['2026-10-10', '2026-09-01']);
  });

  it('cada una trae sus cupos como quedaron: ocupados, pagados, por pagar y libres', () => {
    expect(departures.map(({ reserved, paidSeats, pendingSeats, free }) => ({ reserved, paidSeats, pendingSeats, free }))).toEqual([
      { reserved: 10, paidSeats: 8, pendingSeats: 2, free: 0 },
      { reserved: 5, paidSeats: 5, pendingSeats: 0, free: 5 },
    ]);
  });

  it('quiénes fueron: las reservas no canceladas de esa fecha, las pagadas (completadas y confirmadas) primero', () => {
    expect(departures[0].buyers.map((b) => b.bookingId)).toEqual(['b', 'd', 'a']);
    expect(departures[1].buyers.map((b) => b.bookingId)).toEqual(['e']);
  });

  it('la salida de hoy pasa a esta lista cuando llega su hora (el «ahora» entra como argumento)', () => {
    const today = plan('Hoy', [planDate({ fecha: '2026-10-25' })]); // sale a las 6:00 a. m. de Bogotá
    const beforeDeparture = new Date(Date.UTC(2026, 9, 25, 10, 0, 0)); // 5:00 a. m. en Bogotá
    expect(pastDepartures(today, [], beforeDeparture)).toEqual([]);
    expect(upcomingDepartures(today, [], beforeDeparture).map((d) => d.date.fecha)).toEqual(['2026-10-25']);
    expect(pastDepartures(today, [], TODAY_BOGOTA).map((d) => d.date.fecha)).toEqual(['2026-10-25']);
    expect(upcomingDepartures(today, [], TODAY_BOGOTA)).toEqual([]);
  });

  it('un plan sin salidas pasadas no trae ninguna', () => {
    expect(pastDepartures(plan('Nuevo', [planDate({ fecha: '2026-11-06' })]), buyers, TODAY_BOGOTA)).toEqual([]);
  });
});

describe('ocupación promedio de las salidas pasadas', () => {
  it('pondera por cupos solo las que ya salieron y no se cancelaron, con fecha dentro del período', () => {
    const all = pastOccupancy(guatape, null, TODAY_BOGOTA);
    expect(all).toMatchObject({ taken: 15, offered: 20, departures: 2, rate: 0.75 });
    const last30 = pastOccupancy(guatape, { from: '2026-09-26', to: '2026-10-25' }, TODAY_BOGOTA);
    expect(last30).toMatchObject({ taken: 10, offered: 10, departures: 1, rate: 1 });
  });

  it('sin salidas pasadas en el período no hay tasa', () => {
    expect(pastOccupancy(guatape, { from: '2026-05-01', to: '2026-06-30' }, TODAY_BOGOTA).rate).toBeNull();
    expect(pastOccupancy(plan('Nuevo', [planDate({ fecha: '2026-11-06' })]), null, TODAY_BOGOTA).rate).toBeNull();
  });
});

describe('hora de salida', () => {
  it('se lee como en la app: «9:00 a. m.»', () => {
    expect(departureTimeText('09:00:00').replace(/\s/g, ' ')).toBe('9:00 a. m.');
    expect(departureTimeText('14:30:00').replace(/\s/g, ' ')).toBe('2:30 p. m.');
  });
});
