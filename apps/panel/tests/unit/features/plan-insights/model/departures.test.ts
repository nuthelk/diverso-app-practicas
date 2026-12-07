import { describe, expect, it } from 'vitest';
import { plan, planBuyer, planDate, TODAY_BOGOTA } from '@tests/fixtures';
import { departureTimeText, pastOccupancy, upcomingDepartures } from '@/features/plan-insights/model/departures';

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
