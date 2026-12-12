import { describe, expect, it } from 'vitest';
import { percentChange, pointsChange, periodTrends } from '@/features/overview/model/trends';
import type { Departure } from '@/features/overview/model/departures';
import { rangePeriod, dayPeriod } from '@/features/overview/model/period';
import { sale } from '@tests/fixtures';

describe('percentChange · variación frente al período anterior', () => {
  it('sube o baja, con el porcentaje redondeado y sin signo (el sentido va aparte)', () => {
    expect(percentChange(118, 100)).toEqual({ delta: '18 %', direction: 'up' });
    expect(percentChange(82, 100)).toEqual({ delta: '18 %', direction: 'down' });
    expect(percentChange(1000, 300)).toEqual({ delta: '233 %', direction: 'up' });
    expect(percentChange(3, 7)).toEqual({ delta: '57 %', direction: 'down' });
  });

  it('sin período anterior contra el cual comparar (cero) no hay variación que decir', () => {
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(0, 0)).toBeNull();
  });

  it('sin cambio, o con un cambio que redondea a 0 %, no se muestra', () => {
    expect(percentChange(100, 100)).toBeNull();
    expect(percentChange(1001, 1000)).toBeNull();
  });

  it('bajar a cero es una baja del 100 %', () => {
    expect(percentChange(0, 40)).toEqual({ delta: '100 %', direction: 'down' });
  });
});

describe('pointsChange · variación de la ocupación en puntos', () => {
  it('puntos porcentuales, con «pt» en singular', () => {
    expect(pointsChange(71, 74)).toEqual({ delta: '3 pts', direction: 'down' });
    expect(pointsChange(80, 74)).toEqual({ delta: '6 pts', direction: 'up' });
    expect(pointsChange(75, 74)).toEqual({ delta: '1 pt', direction: 'up' });
  });

  it('sin cambio no se muestra; sin cupos en el período anterior tampoco', () => {
    expect(pointsChange(74, 74)).toBeNull();
    expect(pointsChange(74, null)).toBeNull();
  });
});

const departure = (date: string, booked: number, total: number, cancelled = false): Departure => ({
  id: `${date}-${booked}`,
  planId: 'p',
  date,
  time: '06:00',
  title: 'Plan',
  place: 'Guatapé',
  booked,
  total,
  free: total - booked,
  percent: total > 0 ? Math.round((booked / total) * 100) : 0,
  departed: false,
  today: false,
  pending: 0,
  sold: 0,
  cancelled,
});

describe('periodTrends · la serie de cada cifra dentro del período', () => {
  it('un período corto: un punto por día, en orden', () => {
    const period = rangePeriod('2026-11-02', '2026-11-05');
    const trends = periodTrends(
      [departure('2026-11-02', 4, 10), departure('2026-11-04', 6, 12), departure('2026-11-04', 2, 8)],
      [
        sale({ booking_id: 'a', fecha: '2026-11-02', monto_total: 100000, saldo_agencia: 88000 }),
        sale({ booking_id: 'b', fecha: '2026-11-04', monto_total: 200000, saldo_agencia: 176000 }),
        sale({ booking_id: 'c', fecha: '2026-11-04', monto_total: 50000, saldo_agencia: 44000, booking_estado: 'completada' }),
      ],
      period,
    );
    expect(trends.sold).toEqual([100000, 0, 250000, 0]);
    expect(trends.toReceive).toEqual([88000, 0, 220000, 0]);
    expect(trends.travelers).toEqual([4, 0, 8, 0]);
  });

  it('lo no pagado y lo cancelado no suma a las ventas; una salida cancelada no suma viajeros ni cupos', () => {
    const period = rangePeriod('2026-11-02', '2026-11-03');
    const trends = periodTrends(
      [departure('2026-11-02', 5, 10), departure('2026-11-02', 0, 10, true)],
      [
        sale({ booking_id: 'a', fecha: '2026-11-02', monto_total: 100000, saldo_agencia: 88000, booking_estado: 'pendiente_pago' }),
        sale({ booking_id: 'b', fecha: '2026-11-03', monto_total: 70000, saldo_agencia: 60000, booking_estado: 'cancelada' }),
      ],
      period,
    );
    expect(trends.sold).toEqual([0, 0]);
    expect(trends.travelers).toEqual([5, 0]);
    expect(trends.occupancy).toEqual([50]); // el 3 no tiene cupos: no es un 0 %, simplemente no hay dato
  });

  it('la ocupaci\u00f3n de cada tramo es lo reservado sobre los cupos de ese tramo; los tramos sin cupos se omiten', () => {
    const period = rangePeriod('2026-11-02', '2026-11-05');
    const trends = periodTrends([departure('2026-11-02', 5, 10), departure('2026-11-05', 9, 12), departure('2026-11-05', 3, 12)], [], period);
    expect(trends.occupancy).toEqual([50, 50]); // 5/10 y 12/24
  });

  it('un período largo se reparte en 12 tramos de días seguidos y no pierde ni repite nada', () => {
    const period = rangePeriod('2026-11-01', '2026-11-30');
    const sales = [
      sale({ booking_id: 'first', fecha: '2026-11-01', monto_total: 1000, saldo_agencia: 900 }),
      sale({ booking_id: 'middle', fecha: '2026-11-15', monto_total: 2000, saldo_agencia: 1800 }),
      sale({ booking_id: 'last', fecha: '2026-11-30', monto_total: 4000, saldo_agencia: 3600 }),
    ];
    const { sold } = periodTrends([], sales, period);
    expect(sold).toHaveLength(12);
    expect(sold[0]).toBe(1000);
    expect(sold[11]).toBe(4000);
    expect(sold.reduce((sum, value) => sum + value, 0)).toBe(7000);
    expect(sold.filter((value) => value > 0)).toHaveLength(3);
  });

  it('ventas y salidas fuera del período no se cuelan', () => {
    const period = rangePeriod('2026-11-02', '2026-11-03');
    const trends = periodTrends(
      [departure('2026-11-01', 9, 10), departure('2026-11-04', 9, 10)],
      [sale({ booking_id: 'x', fecha: '2026-11-01' }), sale({ booking_id: 'y', fecha: '2026-11-04' })],
      period,
    );
    expect(trends).toEqual({ sold: [0, 0], toReceive: [0, 0], travelers: [0, 0], occupancy: [] });
  });

  it('un solo día es un solo punto: no hay línea que dibujar', () => {
    const trends = periodTrends([departure('2026-11-05', 4, 10)], [sale({ booking_id: 'a', fecha: '2026-11-05' })], dayPeriod('2026-11-05'));
    expect(trends.sold).toHaveLength(1);
    expect(trends.travelers).toEqual([4]);
  });
});
