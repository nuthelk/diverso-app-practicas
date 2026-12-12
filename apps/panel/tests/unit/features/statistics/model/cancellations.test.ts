import { describe, expect, it } from 'vitest';
import { sale } from '@tests/fixtures';
import {
  cancellationCause,
  cancellationSummary,
  type BookingCancellation,
  type Refund,
} from '@/features/statistics/model/cancellations';

const refund = (partial: Partial<Refund> & Pick<Refund, 'bookingId'>): Refund => ({
  id: `rf-${partial.bookingId}`,
  amount: 100_000,
  percent: 100,
  status: 'aprobado',
  origin: 'cancelacion',
  simulated: false,
  createdAt: '2026-11-02T10:00:00Z',
  ...partial,
});

const cancelled = (booking_id: string, pago_estado: string | null = 'aprobado') =>
  sale({ booking_id, booking_estado: 'cancelada', pago_estado });

describe('por qué se canceló una reserva', () => {
  it('la salida cancelada lo dice la base (cancelacion_origen)', () => {
    expect(cancellationCause(cancelled('a'), 'salida_cancelada', [])).toBe('departure');
  });

  it('pagada y sin origen (la base solo escribe «salida_cancelada»): la canceló el viajero', () => {
    expect(cancellationCause(cancelled('a'), null, [])).toBe('traveler');
    expect(cancellationCause(cancelled('a', 'reembolsado'), null, [])).toBe('traveler');
    expect(cancellationCause(cancelled('a'), 'viajero', [])).toBe('traveler');
  });

  it('nunca se pagó (venció o se canceló antes del pago): no es una venta cancelada', () => {
    expect(cancellationCause(cancelled('a', null), null, [])).toBe('unpaid');
    expect(cancellationCause(cancelled('a', 'pendiente'), null, [])).toBe('unpaid');
    expect(cancellationCause(cancelled('a', 'rechazado'), 'viajero', [])).toBe('unpaid');
    expect(cancellationCause(cancelled('a', null), 'salida_cancelada', [])).toBe('unpaid');
    expect(cancellationCause(cancelled('a'), 'vencimiento', [])).toBe('unpaid');
  });

  it('un pago que llegó tarde (o por otro monto) y se devolvió entero tampoco es una venta', () => {
    expect(cancellationCause(cancelled('a'), null, [refund({ bookingId: 'a', origin: 'pago_tardio' })])).toBe('unpaid');
    expect(cancellationCause(cancelled('a'), null, [refund({ bookingId: 'a', origin: 'monto_no_coincide' })])).toBe('unpaid');
    expect(cancellationCause(cancelled('a'), null, [refund({ bookingId: 'b', origin: 'pago_tardio' })])).toBe('traveler');
  });
});

describe('resumen de cancelaciones del período', () => {
  const rows = [
    sale({ booking_id: 'p1' }),
    sale({ booking_id: 'p2', booking_estado: 'completada' }),
    sale({ booking_id: 'p3' }),
    sale({ booking_id: 'p4' }),
    sale({ booking_id: 'p5' }),
    sale({ booking_id: 'p6' }),
    sale({ booking_id: 'pend', booking_estado: 'pendiente_pago', pago_estado: null }),
    cancelled('v1'),
    cancelled('v2'),
    cancelled('s1'),
    cancelled('x1', null),
    cancelled('x2', 'pendiente'),
    cancelled('x3', null),
  ];
  const origins: BookingCancellation[] = [
    { bookingId: 'v1', origin: null },
    { bookingId: 'v2', origin: null },
    { bookingId: 's1', origin: 'salida_cancelada' },
    { bookingId: 'x3', origin: 'salida_cancelada' },
  ];
  const refunds = [
    refund({ bookingId: 'v1', amount: 200_000, status: 'aprobado' }),
    refund({ bookingId: 'v2', amount: 50_000, status: 'pendiente' }),
    refund({ bookingId: 's1', amount: 300_000, status: 'rechazado' }),
    refund({ bookingId: 'x1', amount: 90_000, origin: 'pago_tardio' }),
    refund({ bookingId: 'otra', amount: 999_000 }),
  ];

  it('tasa de cancelación: canceladas después de pagar sobre todas las pagadas (las que nunca se pagaron, aparte)', () => {
    const s = cancellationSummary(rows, origins, refunds);
    expect(s.paid).toBe(9);
    expect(s.cancelled).toBe(3);
    expect(s.rate).toBeCloseTo(3 / 9);
    expect(s.traveler).toBe(2);
    expect(s.departure).toBe(1);
    expect(s.unpaid).toBe(3);
  });

  it('reembolsos de esas cancelaciones: total de los aprobados y pendientes, y cuántos hay en cada estado', () => {
    expect(cancellationSummary(rows, origins, refunds).refunds).toEqual({ total: 250_000, approved: 1, pending: 1, rejected: 1 });
  });

  it('una reserva repetida en la vista se cuenta una vez', () => {
    expect(cancellationSummary([...rows, cancelled('v1')], origins, refunds).cancelled).toBe(3);
  });

  it('sin reservas pagadas: sin tasa (no divide por cero)', () => {
    const s = cancellationSummary([cancelled('x', null)], [], []);
    expect(s).toEqual({
      paid: 0,
      cancelled: 0,
      rate: null,
      traveler: 0,
      departure: 0,
      unpaid: 1,
      byPlan: [],
      refunds: { total: 0, approved: 0, pending: 0, rejected: 0 },
    });
  });

  it('por plan: las canceladas después de pagar de cada plan, de más a menos y por nombre a igual cantidad; las que nunca se pagaron no cuentan', () => {
    const byPlan = [
      sale({ booking_id: 'a', plan_titulo: 'Río Claro' }),
      { ...cancelled('b'), plan_titulo: 'Río Claro' },
      { ...cancelled('c'), plan_titulo: 'Guatapé' },
      { ...cancelled('d'), plan_titulo: 'Escapada' },
      { ...cancelled('e'), plan_titulo: 'Río Claro' },
      { ...cancelled('f', null), plan_titulo: 'Santa Fe' },
    ];
    expect(cancellationSummary(byPlan, [], []).byPlan).toEqual([
      { title: 'Río Claro', count: 2 },
      { title: 'Escapada', count: 1 },
      { title: 'Guatapé', count: 1 },
    ]);
  });
});
