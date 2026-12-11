import { describe, expect, it } from 'vitest';
import {
  filterSales,
  filterByPlan,
  planTitles,
  salesTotals,
  paidSales,
  hasRange,
  rangeIssue,
  tripRangeQuery,
  lastDays,
  rangeNote,
  emptyRangeTitle,
  ALL_PLANS,
  NO_RANGE,
} from '@/features/sales/model/sales';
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

  it('«pagadas» junta las confirmadas y las completadas; los demás estados dejan solo sus reservas', () => {
    expect(ids(filterSales(list, 'paid'))).toEqual(['a', 'b']);
    expect(ids(filterSales(list, 'cancelled'))).toEqual(['d']);
    expect(ids(filterSales(list, 'pending'))).toEqual(['c']);
  });

  it('un estado sin reservas devuelve lista vacía', () => {
    expect(filterSales([list[0]], 'cancelled')).toEqual([]);
  });
});

describe('filtro por plan', () => {
  const byPlan = [
    sale({ booking_id: 'a', plan_titulo: 'Street food tour' }),
    sale({ booking_id: 'b', plan_titulo: 'Comuna 13 + cable' }),
    sale({ booking_id: 'c', plan_titulo: 'Street food tour' }),
    sale({ booking_id: 'd', plan_titulo: 'Árboles del Arví' }),
  ];

  it('los planes son los de las ventas, una vez cada uno y en orden alfabético (las tildes no van al final)', () => {
    expect(planTitles(byPlan)).toEqual(['Árboles del Arví', 'Comuna 13 + cable', 'Street food tour']);
  });

  it('el plan elegido sigue en la lista aunque ya no tenga ventas (por ejemplo, al cambiar las fechas)', () => {
    expect(planTitles([byPlan[1]], 'Street food tour')).toEqual(['Comuna 13 + cable', 'Street food tour']);
    expect(planTitles([byPlan[1]], ALL_PLANS)).toEqual(['Comuna 13 + cable']);
  });

  it('sin ventas no hay planes', () => {
    expect(planTitles([])).toEqual([]);
  });

  it('«todos los planes» no filtra; un plan deja solo sus reservas', () => {
    expect(ids(filterByPlan(byPlan, ALL_PLANS))).toEqual(['a', 'b', 'c', 'd']);
    expect(ids(filterByPlan(byPlan, 'Street food tour'))).toEqual(['a', 'c']);
    expect(filterByPlan(byPlan, 'Plan sin ventas')).toEqual([]);
  });
});

describe('rango de fechas del viaje', () => {
  it('sin fechas no hay rango; con una sola ya lo hay', () => {
    expect(hasRange(NO_RANGE)).toBe(false);
    expect(hasRange({ from: '2026-11-01', to: '' })).toBe(true);
    expect(hasRange({ from: '', to: '2026-11-30' })).toBe(true);
  });

  it('«Desde» después de «Hasta» es un error; el mismo día o un lado abierto, no', () => {
    expect(rangeIssue({ from: '2026-11-30', to: '2026-11-01' })).toBe('La fecha «Hasta» no puede ser anterior a «Desde».');
    expect(rangeIssue({ from: '2026-11-01', to: '2026-11-01' })).toBeNull();
    expect(rangeIssue({ from: '2026-11-01', to: '' })).toBeNull();
    expect(rangeIssue({ from: '', to: '2026-11-01' })).toBeNull();
    expect(rangeIssue(NO_RANGE)).toBeNull();
  });

  it('la consulta lleva solo los lados que tienen fecha', () => {
    expect(tripRangeQuery(NO_RANGE)).toEqual({});
    expect(tripRangeQuery({ from: '2026-11-01', to: '' })).toStrictEqual({ from: '2026-11-01' });
    expect(tripRangeQuery({ from: '', to: '2026-11-30' })).toStrictEqual({ to: '2026-11-30' });
    expect(tripRangeQuery({ from: '2026-11-01', to: '2026-11-30' })).toStrictEqual({ from: '2026-11-01', to: '2026-11-30' });
  });
});

describe('últimos días', () => {
  it('el rango termina hoy (día de Bogotá) e incluye los días pedidos', () => {
    expect(lastDays(30, new Date('2026-12-11T15:00:00Z'))).toEqual({ from: '2026-11-12', to: '2026-12-11' });
    expect(lastDays(7, new Date('2026-12-11T15:00:00Z'))).toEqual({ from: '2026-12-05', to: '2026-12-11' });
  });

  it('usa el día de Bogotá aunque en UTC ya sea el siguiente', () => {
    expect(lastDays(1, new Date('2026-12-12T03:00:00Z'))).toEqual({ from: '2026-12-11', to: '2026-12-11' });
  });
});

describe('nota del período', () => {
  it('sin fechas habla de todas; con un lado abierto, dice desde o hasta', () => {
    expect(rangeNote(NO_RANGE)).toBe('Todas las fechas');
    expect(rangeNote({ from: '2026-11-11', to: '' })).toBe('Desde el 11 nov de 2026');
    expect(rangeNote({ from: '', to: '2026-12-11' })).toBe('Hasta el 11 dic de 2026');
  });

  it('con dos fechas escribe el año una vez cuando es el mismo, y el mes una vez cuando es el mismo', () => {
    expect(rangeNote({ from: '2026-11-11', to: '2026-12-11' })).toBe('Del 11 nov al 11 dic de 2026');
    expect(rangeNote({ from: '2026-12-01', to: '2026-12-07' })).toBe('Del 1 al 7 dic de 2026');
    expect(rangeNote({ from: '2026-12-07', to: '2026-12-07' })).toBe('El 7 dic de 2026');
    expect(rangeNote({ from: '2025-12-28', to: '2026-01-03' })).toBe('Del 28 dic 2025 al 3 ene 2026');
  });
});

describe('título de «sin ventas en esas fechas»', () => {
  it('nombra las dos fechas con el mes en letras', () => {
    expect(emptyRangeTitle({ from: '2026-12-01', to: '2026-12-07' })).toBe('No hay ventas entre el 1 y el 7 de diciembre de 2026.');
    expect(emptyRangeTitle({ from: '2026-11-28', to: '2026-12-07' })).toBe(
      'No hay ventas entre el 28 de noviembre y el 7 de diciembre de 2026.',
    );
    expect(emptyRangeTitle({ from: '2025-12-28', to: '2026-01-03' })).toBe(
      'No hay ventas entre el 28 de diciembre de 2025 y el 3 de enero de 2026.',
    );
  });

  it('con un solo día o con un lado abierto cambia la preposición', () => {
    expect(emptyRangeTitle({ from: '2026-12-07', to: '2026-12-07' })).toBe('No hay ventas el 7 de diciembre de 2026.');
    expect(emptyRangeTitle({ from: '2026-12-01', to: '' })).toBe('No hay ventas desde el 1 de diciembre de 2026.');
    expect(emptyRangeTitle({ from: '', to: '2026-12-07' })).toBe('No hay ventas hasta el 7 de diciembre de 2026.');
  });
});
