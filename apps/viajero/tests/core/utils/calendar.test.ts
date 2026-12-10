import { daysInMonth, monthCells, weekdayOffset } from '@/core/utils/calendar';

/**
 * Cuentas de calendario puras (sin reloj ni zona): los días de un mes y dónde cae su día 1 en una
 * semana que empieza el domingo (como el calendario de «Fecha del plan»).
 */

describe('daysInMonth', () => {
  test('los meses de 30 y de 31 días', () => {
    expect(daysInMonth(2026, 1)).toBe(31);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  test('febrero: 28 días, 29 en los bisiestos (y no en los siglos que no lo son)', () => {
    expect(daysInMonth(2023, 2)).toBe(28);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(1900, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
  });
});

describe('weekdayOffset', () => {
  test('0 si el mes empieza en domingo, 6 si en sábado', () => {
    // 1 de marzo de 2026 fue domingo; 1 de agosto de 2026, sábado.
    expect(weekdayOffset(2026, 3)).toBe(0);
    expect(weekdayOffset(2026, 8)).toBe(6);
  });

  test('1 de marzo de 1996 fue viernes: 5 casillas vacías', () => {
    expect(weekdayOffset(1996, 3)).toBe(5);
  });
});

describe('monthCells', () => {
  test('las casillas vacías de la primera semana y luego los días, en orden', () => {
    const cells = monthCells(1996, 3);
    expect(cells.slice(0, 7)).toEqual([null, null, null, null, null, 1, 2]);
    expect(cells).toHaveLength(5 + 31);
    expect(cells.at(-1)).toBe(31);
  });

  test('un mes que empieza en domingo no lleva casillas vacías; febrero bisiesto llega al 29', () => {
    expect(monthCells(2026, 3)[0]).toBe(1);
    const leap = monthCells(2024, 2).filter((c) => c !== null);
    expect(leap).toHaveLength(29);
    expect(leap.at(-1)).toBe(29);
  });
});
