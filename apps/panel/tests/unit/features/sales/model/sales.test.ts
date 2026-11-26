import { describe, expect, it } from 'vitest';
import { filterSales, salesTotals, paidSales } from '@/features/sales/model/sales';
import { sale } from '@tests/fixtures';

const list = [
  sale({ booking_id: 'a', booking_estado: 'confirmada', monto_total: 200000, comision: 24000, saldo_agencia: 176000 }),
  sale({ booking_id: 'b', booking_estado: 'completada', monto_total: 100000, comision: 12000, saldo_agencia: 88000 }),
  sale({ booking_id: 'c', booking_estado: 'pendiente_pago', monto_total: 50000, comision: 6000, saldo_agencia: 44000 }),
  sale({ booking_id: 'd', booking_estado: 'cancelada', monto_total: 70000, comision: 8400, saldo_agencia: 61600 }),
];

const ids = (v: typeof list) => v.map((x) => x.booking_id);

describe('ventasPagadas', () => {
  it('deja confirmadas y completadas', () => {
    expect(ids(paidSales(list))).toEqual(['a', 'b']);
  });

  it('sin ventas devuelve lista vacía', () => {
    expect(paidSales([])).toEqual([]);
  });
});

describe('totalesVentas', () => {
  it('suma monto, comisión y saldo de las reservas pagadas', () => {
    expect(salesTotals(paidSales(list))).toEqual({
      total: 300000,
      commission: 36000,
      balance: 264000,
    });
  });

  it('sin ventas todo es cero', () => {
    expect(salesTotals([])).toEqual({ total: 0, commission: 0, balance: 0 });
  });
});

describe('filtrarVentas', () => {
  it('«todas» no filtra', () => {
    expect(ids(filterSales(list, 'all'))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('«confirmadas» equivale a las pagadas', () => {
    expect(ids(filterSales(list, 'paid'))).toEqual(['a', 'b']);
  });

  it('«pendientes» deja solo pendiente_pago', () => {
    expect(ids(filterSales(list, 'pending'))).toEqual(['c']);
  });
});
