import { describe, expect, it } from 'vitest';
import { sale } from '@tests/fixtures';
import { leadDays, salesFigures, uniqueBookings } from '@/features/statistics/model/sales-figures';

const rows = [
  sale({ booking_id: 'a', booking_estado: 'confirmada', pax: 2, monto_total: 200_000, comision: 24_000, saldo_agencia: 176_000 }),
  sale({ booking_id: 'b', booking_estado: 'completada', pax: 3, monto_total: 300_000, comision: 36_000, saldo_agencia: 264_000 }),
  sale({ booking_id: 'c', booking_estado: 'pendiente_pago', pago_estado: null, pax: 4, monto_total: 400_000, saldo_agencia: 352_000 }),
  sale({ booking_id: 'd', booking_estado: 'cancelada', pax: 1, monto_total: 100_000, saldo_agencia: 88_000 }),
];

describe('una fila por reserva', () => {
  it('si la vista repite una reserva (dos pagos), queda una sola, la del pago aprobado', () => {
    const rejected = sale({ booking_id: 'a', pago_estado: 'rechazado', referencia: 'R-1' });
    const approved = sale({ booking_id: 'a', pago_estado: 'aprobado', referencia: 'R-2' });
    expect(uniqueBookings([rejected, approved, sale({ booking_id: 'b' })]).map((r) => [r.booking_id, r.referencia])).toEqual([
      ['a', 'R-2'],
      ['b', null],
    ]);
    expect(uniqueBookings([approved, rejected])).toEqual([approved]);
  });
});

describe('cifras de ventas del período', () => {
  it('solo cuentan las reservas pagadas (confirmadas y completadas)', () => {
    const f = salesFigures(rows);
    expect(f.bookings).toBe(2);
    expect(f.travelers).toBe(5);
    expect(f.gross).toBe(500_000);
    expect(f.commission).toBe(60_000);
    // Ingresos netos: lo que le queda a la agencia (saldo_agencia), después de la comisión.
    expect(f.net).toBe(440_000);
  });

  it('ticket promedio: lo que paga una reserva en total; viajeros por reserva', () => {
    const f = salesFigures(rows);
    expect(f.averageTicket).toBe(250_000);
    expect(f.travelersPerBooking).toBe(2.5);
  });

  it('una reserva repetida en la vista no se cuenta dos veces', () => {
    expect(salesFigures([...rows, rows[0]]).bookings).toBe(2);
  });

  it('sin ventas pagadas: ceros, y sin promedios (no divide por cero)', () => {
    const f = salesFigures([rows[2], rows[3]]);
    expect(f).toEqual({
      gross: 0,
      commission: 0,
      net: 0,
      bookings: 0,
      travelers: 0,
      averageTicket: null,
      travelersPerBooking: null,
      leadDays: null,
    });
    expect(salesFigures([])).toEqual(f);
  });
});

describe('anticipación (días entre la reserva y el viaje)', () => {
  it('cuenta desde el día de la reserva en Bogotá hasta el día del viaje', () => {
    // 1-oct 03:00 UTC es todavía el 30 de septiembre en Bogotá: 10 días hasta el 10 de octubre.
    expect(leadDays(sale({ booking_id: 'a', created_at: '2026-10-01T03:00:00+00:00', fecha: '2026-10-10' }))).toBe(10);
    expect(leadDays(sale({ booking_id: 'a', created_at: '2026-10-01T15:00:00Z', fecha: '2026-10-10' }))).toBe(9);
  });

  it('reservar el mismo día es 0; sin fecha de reserva no hay dato', () => {
    expect(leadDays(sale({ booking_id: 'a', created_at: '2026-10-10T12:00:00Z', fecha: '2026-10-10' }))).toBe(0);
    expect(leadDays(sale({ booking_id: 'a', fecha: '2026-10-10' }))).toBeNull();
  });

  it('la anticipación media es el promedio de las reservas pagadas que la tienen', () => {
    const f = salesFigures([
      sale({ booking_id: 'a', created_at: '2026-10-01T15:00:00Z', fecha: '2026-10-10' }),
      sale({ booking_id: 'b', created_at: '2026-10-09T15:00:00Z', fecha: '2026-10-10' }),
      sale({ booking_id: 'c', fecha: '2026-10-10' }),
      sale({ booking_id: 'd', booking_estado: 'cancelada', created_at: '2026-01-01T15:00:00Z', fecha: '2026-10-10' }),
    ]);
    expect(f.leadDays).toBe(5);
  });
});
