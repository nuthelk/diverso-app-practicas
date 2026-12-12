import { describe, expect, it } from 'vitest';
import { planBuyer, TODAY_BOGOTA } from '@tests/fixtures';
import { salesByMonth } from '@/features/plan-insights/model/buyers';
import { chartScale, compactMoney, monthBars } from '@/features/plan-insights/model/sales-chart';

/** Una reserva pagada del mes de `date` (yyyy-mm-dd) por `amount`. */
const paid = (id: string, date: string, amount: number) => planBuyer({ bookingId: id, date, amount });

describe('barras de «Ventas por mes»', () => {
  it('rellena con ceros los meses sin ventas entre el primero y el último, para que el eje no engañe', () => {
    const months = salesByMonth([paid('a', '2026-08-15', 100000), paid('b', '2026-11-06', 300000)]);
    const bars = monthBars(months, TODAY_BOGOTA);
    expect(bars.map((bar) => [bar.month, bar.short, bar.amount, bar.bookings])).toEqual([
      ['2026-08', 'ago', 100000, 1],
      ['2026-09', 'sep', 0, 0],
      ['2026-10', 'oct', 0, 0],
      ['2026-11', 'nov', 300000, 1],
    ]);
  });

  it('marca como actual el mes de hoy en Bogotá y solo ese', () => {
    const months = salesByMonth([paid('a', '2026-09-05', 100000), paid('b', '2026-11-06', 300000)]);
    const bars = monthBars(months, TODAY_BOGOTA); // 25-oct-2026
    expect(bars.filter((bar) => bar.current).map((bar) => bar.month)).toEqual(['2026-10']);
  });

  it('si hoy cae fuera de los meses con ventas, ninguna barra es la actual', () => {
    const bars = monthBars(salesByMonth([paid('a', '2026-03-05', 100000)]), TODAY_BOGOTA);
    expect(bars.some((bar) => bar.current)).toBe(false);
  });

  it('usa el nombre del mes con año para la etiqueta y sin ventas no inventa barras', () => {
    expect(monthBars(salesByMonth([paid('a', '2026-11-06', 129000)]), TODAY_BOGOTA)[0]).toMatchObject({ label: 'Noviembre 2026', short: 'nov' });
    expect(monthBars([], TODAY_BOGOTA)).toEqual([]);
  });
});

describe('escala del eje de las ventas', () => {
  it('redondea hacia arriba a un tope «redondo» con cuatro tramos iguales', () => {
    expect(chartScale(1_980_000)).toEqual({ top: 2_000_000, ticks: [2_000_000, 1_500_000, 1_000_000, 500_000, 0] });
    expect(chartScale(387_000)).toEqual({ top: 400_000, ticks: [400_000, 300_000, 200_000, 100_000, 0] });
    expect(chartScale(2_100_000)).toEqual({ top: 2_400_000, ticks: [2_400_000, 1_800_000, 1_200_000, 600_000, 0] });
  });

  it('un máximo exacto no sube de más y sin ventas el tope es el mínimo', () => {
    expect(chartScale(2_000_000).top).toBe(2_000_000);
    expect(chartScale(0).top).toBeGreaterThan(0);
  });
});

describe('dinero compacto del eje', () => {
  it('escribe millones con coma y miles con «mil»', () => {
    expect(compactMoney(2_000_000)).toBe('$ 2 M');
    expect(compactMoney(1_500_000)).toBe('$ 1,5 M');
    expect(compactMoney(500_000)).toBe('$ 500 mil');
    expect(compactMoney(0)).toBe('0');
  });
});
