import { describe, expect, it } from 'vitest';
import { sale } from '@tests/fixtures';
import { averagePerUnit, bucketUnit, currentBucketIndex, revenueBuckets } from '@/features/statistics/model/revenue';

const SIX_MONTHS = { from: '2026-06-01', to: '2026-11-30' };
const THIRTY_DAYS = { from: '2026-10-05', to: '2026-11-03' };

const paid = (booking_id: string, fecha: string, saldo_agencia: number, pax = 2) =>
  sale({ booking_id, fecha, saldo_agencia, pax, monto_total: saldo_agencia, comision: 0 });

describe('unidad del gráfico', () => {
  it('por semana hasta 62 días; por mes desde ahí', () => {
    expect(bucketUnit(THIRTY_DAYS)).toBe('week');
    expect(bucketUnit({ from: '2026-09-01', to: '2026-11-01' })).toBe('week');
    expect(bucketUnit({ from: '2026-09-01', to: '2026-11-02' })).toBe('month');
    expect(bucketUnit(SIX_MONTHS)).toBe('month');
  });
});

describe('ingresos netos por mes del viaje', () => {
  const buckets = revenueBuckets(
    [
      paid('a', '2026-06-03', 1_000_000, 2),
      paid('b', '2026-06-28', 500_000, 3),
      paid('c', '2026-08-15', 700_000, 1),
      sale({ booking_id: 'd', fecha: '2026-08-16', booking_estado: 'cancelada', saldo_agencia: 9_000_000 }),
      sale({ booking_id: 'e', fecha: '2026-08-16', booking_estado: 'pendiente_pago', saldo_agencia: 9_000_000 }),
      paid('f', '2026-11-30', 300_000, 4),
      paid('g', '2026-12-01', 9_000_000),
      paid('a', '2026-06-03', 1_000_000, 2),
    ],
    SIX_MONTHS,
  );

  it('un mes por barra, también los meses sin ventas', () => {
    expect(buckets.map((b) => b.label)).toEqual(['Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov']);
    expect(buckets.map((b) => [b.from, b.to])[0]).toEqual(['2026-06-01', '2026-06-30']);
    expect(buckets.map((b) => b.spokenLabel)).toEqual(['junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre']);
  });

  it('suma el saldo de la agencia, las reservas y los viajeros pagados de cada mes (una vez por reserva)', () => {
    expect(buckets.map((b) => b.net)).toEqual([1_500_000, 0, 700_000, 0, 0, 300_000]);
    expect(buckets.map((b) => b.bookings)).toEqual([2, 0, 1, 0, 0, 1]);
    expect(buckets.map((b) => b.travelers)).toEqual([5, 0, 1, 0, 0, 4]);
  });

  it('si el período cruza de año, cada mes lleva su año', () => {
    const b = revenueBuckets([], { from: '2025-11-01', to: '2026-01-31' });
    expect(b.map((x) => x.label)).toEqual(['Nov 2025', 'Dic 2025', 'Ene 2026']);
    expect(b.map((x) => x.spokenLabel)).toEqual(['noviembre de 2025', 'diciembre de 2025', 'enero de 2026']);
  });
});

describe('ingresos netos por semana del viaje (períodos cortos)', () => {
  const buckets = revenueBuckets([paid('a', '2026-10-05', 100_000), paid('b', '2026-11-01', 50_000), paid('c', '2026-11-03', 70_000)], THIRTY_DAYS);

  it('semanas de lunes a domingo, recortadas al período', () => {
    expect(buckets.map((b) => [b.from, b.to])).toEqual([
      ['2026-10-05', '2026-10-11'],
      ['2026-10-12', '2026-10-18'],
      ['2026-10-19', '2026-10-25'],
      ['2026-10-26', '2026-11-01'],
      ['2026-11-02', '2026-11-03'],
    ]);
    expect(buckets.map((b) => b.label)).toEqual(['5–11 oct', '12–18 oct', '19–25 oct', '26 oct – 1 nov', '2–3 nov']);
    expect(buckets[3].spokenLabel).toBe('del 26 de octubre al 1 de noviembre');
    expect(buckets[0].spokenLabel).toBe('del 5 al 11 de octubre');
  });

  it('cada venta cae en su semana', () => {
    expect(buckets.map((b) => b.net)).toEqual([100_000, 0, 0, 50_000, 70_000]);
  });

  it('una semana de un solo día se nombra por ese día', () => {
    const b = revenueBuckets([], { from: '2026-11-01', to: '2026-11-03' });
    expect(b.map((x) => x.label)).toEqual(['1 nov', '2–3 nov']);
    expect(b[0].spokenLabel).toBe('el 1 de noviembre');
  });
});

describe('promedio por mes o por semana del período anterior (la línea de referencia)', () => {
  it('meses completos: el total entre el número de meses', () => {
    expect(averagePerUnit(39_000_000, { from: '2025-12-01', to: '2026-05-31' }, 'month')).toBe(6_500_000);
  });

  it('por semana: el total entre las semanas que tiene el período (días / 7)', () => {
    expect(averagePerUnit(300_000, { from: '2026-09-05', to: '2026-10-04' }, 'week')).toBe(70_000);
  });

  it('días sueltos por mes: el total entre los meses que equivalen esos días', () => {
    expect(averagePerUnit(1_000_000, { from: '2026-01-01', to: '2026-03-02' }, 'month')).toBeCloseTo(1_000_000 / (61 / (365.25 / 12)));
  });

  it('sin ventas antes, el promedio es 0', () => {
    expect(averagePerUnit(0, { from: '2025-12-01', to: '2026-05-31' }, 'month')).toBe(0);
  });
});

describe('el tramo en curso', () => {
  const buckets = revenueBuckets([], THIRTY_DAYS);

  it('es el tramo que contiene el día de hoy', () => {
    expect(currentBucketIndex(buckets, '2026-10-05')).toBe(0);
    expect(currentBucketIndex(buckets, '2026-10-12')).toBe(1);
    expect(currentBucketIndex(buckets, '2026-11-03')).toBe(buckets.length - 1);
  });

  it('si hoy cae fuera del período no hay tramo en curso', () => {
    expect(currentBucketIndex(buckets, '2026-10-04')).toBeNull();
    expect(currentBucketIndex(buckets, '2026-11-04')).toBeNull();
  });
});
