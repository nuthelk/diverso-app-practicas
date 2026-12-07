import { describe, expect, it } from 'vitest';
import { planBuyer, TODAY_BOGOTA } from '@tests/fixtures';
import {
  buyerFigures,
  buyersIn,
  isPaid,
  paymentMethods,
  periodRange,
  periodText,
  salesByMonth,
  statusCounts,
} from '@/features/plan-insights/model/buyers';

describe('período de la página del plan', () => {
  it('«30 días», «3 meses» y «6 meses» son los de Estadísticas; «Desde el inicio» no acota', () => {
    expect(periodRange('days30', TODAY_BOGOTA)).toEqual({ from: '2026-09-26', to: '2026-10-25' });
    expect(periodRange('months3', TODAY_BOGOTA)).toEqual({ from: '2026-08-01', to: '2026-10-31' });
    expect(periodRange('months6', TODAY_BOGOTA)).toEqual({ from: '2026-05-01', to: '2026-10-31' });
    expect(periodRange('all', TODAY_BOGOTA)).toBeNull();
  });

  it('la línea explicativa dice que cuenta las reservas hechas en el período', () => {
    expect(periodText({ from: '2026-08-01', to: '2026-10-31' })).toBe(
      'Cuenta las reservas hechas del 1 de agosto de 2026 al 31 de octubre de 2026.',
    );
    expect(periodText(null)).toBe('Cuenta todas las reservas del plan, desde la primera.');
  });
});

describe('reservas del período (por el día en que se hicieron, en Bogotá)', () => {
  const days30 = { from: '2026-09-26', to: '2026-10-25' };
  const buyers = [
    planBuyer({ bookingId: 'a', createdAt: '2026-10-26T03:30:00Z' }), // 25-oct 22:30 en Bogotá: dentro
    planBuyer({ bookingId: 'b', createdAt: '2026-10-26T05:30:00Z' }), // 26-oct 00:30 en Bogotá: fuera
    planBuyer({ bookingId: 'c', createdAt: '2026-09-26T05:00:00Z' }), // 26-sep 00:00 en Bogotá: dentro (primer día)
    planBuyer({ bookingId: 'd', createdAt: '2026-09-26T04:59:00Z' }), // 25-sep 23:59 en Bogotá: fuera
  ];

  it('deja las reservas hechas dentro del rango, sin importar la fecha del viaje', () => {
    expect(buyersIn(buyers, days30).map((b) => b.bookingId)).toEqual(['a', 'c']);
    expect(buyersIn([planBuyer({ bookingId: 'x', date: '2027-01-01', createdAt: '2026-10-01T15:00:00Z' })], days30)).toHaveLength(1);
  });

  it('sin rango («Desde el inicio») deja todas', () => {
    expect(buyersIn(buyers, null)).toHaveLength(4);
  });
});

describe('cifras de las reservas pagadas', () => {
  const buyers = [
    planBuyer({ bookingId: 'a', pax: 2, amount: 200000, commission: 24000, agencyBalance: 176000 }),
    planBuyer({ bookingId: 'b', status: 'completada', pax: 1, amount: 100000, commission: 12000, agencyBalance: 88000 }),
    planBuyer({ bookingId: 'c', status: 'pendiente_pago', method: null, pax: 3, amount: 300000, commission: 36000, agencyBalance: 264000 }),
    planBuyer({ bookingId: 'd', status: 'cancelada', method: null, pax: 4, amount: 400000, commission: 48000, agencyBalance: 352000 }),
  ];

  it('solo confirmadas y completadas son pagadas', () => {
    expect(buyers.map(isPaid)).toEqual([true, true, false, false]);
  });

  it('suman ventas, viajeros, comisión y saldo de las pagadas; la pendiente y la cancelada no cuentan', () => {
    expect(buyerFigures(buyers)).toEqual({ gross: 300000, bookings: 2, travelers: 3, commission: 36000, balance: 264000 });
  });

  it('sin reservas pagadas todo es cero', () => {
    expect(buyerFigures([buyers[2], buyers[3]])).toEqual({ gross: 0, bookings: 0, travelers: 0, commission: 0, balance: 0 });
  });

  it('cuenta las reservas por estado y lo que está sin cobrar', () => {
    expect(statusCounts(buyers)).toEqual({ total: 4, paid: 2, confirmed: 1, completed: 1, pending: 1, pendingAmount: 300000, cancelled: 1 });
  });
});

describe('ventas por mes del viaje', () => {
  it('agrupa las pagadas por el mes de la fecha del viaje, del más viejo al más nuevo', () => {
    const months = salesByMonth([
      planBuyer({ bookingId: 'a', date: '2026-12-04', amount: 200000 }),
      planBuyer({ bookingId: 'b', date: '2026-10-09', amount: 100000 }),
      planBuyer({ bookingId: 'c', date: '2026-10-23', amount: 50000 }),
      planBuyer({ bookingId: 'd', date: '2026-11-06', amount: 999999, status: 'pendiente_pago' }),
      planBuyer({ bookingId: 'e', date: '2026-11-13', amount: 999999, status: 'cancelada' }),
    ]);
    expect(months).toEqual([
      { key: '2026-10', label: 'Octubre 2026', amount: 150000, bookings: 2 },
      { key: '2026-12', label: 'Diciembre 2026', amount: 200000, bookings: 1 },
    ]);
  });

  it('sin ventas pagadas no hay meses', () => {
    expect(salesByMonth([planBuyer({ bookingId: 'a', status: 'cancelada' })])).toEqual([]);
  });
});

describe('medios de pago de las pagadas', () => {
  it('cuenta solo las pagadas, de más a menos usado, y suma las billeteras', () => {
    const methods = paymentMethods([
      planBuyer({ bookingId: 'a', method: 'tarjeta' }),
      planBuyer({ bookingId: 'b', method: 'nequi' }),
      planBuyer({ bookingId: 'c', method: 'tarjeta', status: 'completada' }),
      planBuyer({ bookingId: 'd', method: null, status: 'pendiente_pago' }),
      planBuyer({ bookingId: 'e', method: 'pse', status: 'cancelada' }),
    ]);
    expect(methods.paid).toBe(3);
    expect(methods.shares.map((s) => [s.label, s.count])).toEqual([
      ['Tarjeta', 2],
      ['Nequi', 1],
    ]);
    expect(methods.wallets).toBeCloseTo(1 / 3);
  });
});
