import { planTopBarMetrics, TOP_BAR_FADE, topBarOpacity } from '@/features/plan/components/PlanTopBar';

/**
 * Barra superior de la ficha que aparece al scrollear: medidas (la fila de los botones de vidrio)
 * y la opacidad según el scroll. El umbral es el mismo de los íconos de la barra de estado: la hoja
 * (en y = 312 − scroll) llega a la altura de los botones.
 */

describe('medidas', () => {
  test('con zona segura (24): botones a 29, barra de 24 + 5 + 48 + 5 = 82; umbral cuando la hoja llega a la fila', () => {
    const m = planTopBarMetrics(24);
    expect(m).toEqual({ glassTop: 29, height: 82, threshold: 312 - 82 - TOP_BAR_FADE / 2 });
  });

  test('sin zona segura (web): botones a 16 y el mismo margen abajo (80)', () => {
    expect(planTopBarMetrics(0)).toMatchObject({ glassTop: 16, height: 80 });
  });

  test('con otra foto (la de 240 del detalle de la reserva) el umbral sale de su alto', () => {
    expect(planTopBarMetrics(24, 240)).toEqual({ glassTop: 29, height: 82, threshold: 240 - 28 - 82 - TOP_BAR_FADE / 2 });
  });

  test('el fundido es corto (24–40 px)', () => {
    expect(TOP_BAR_FADE).toBeGreaterThanOrEqual(24);
    expect(TOP_BAR_FADE).toBeLessThanOrEqual(40);
  });
});

describe('opacidad', () => {
  const { threshold } = planTopBarMetrics(24);

  test('0 con la foto debajo, 1 pasado el umbral, a la mitad en el umbral', () => {
    expect(topBarOpacity(0, threshold, false)).toBe(0);
    expect(topBarOpacity(threshold - TOP_BAR_FADE / 2, threshold, false)).toBe(0);
    expect(topBarOpacity(threshold, threshold, false)).toBeCloseTo(0.5, 5);
    expect(topBarOpacity(threshold + TOP_BAR_FADE / 2, threshold, false)).toBe(1);
    expect(topBarOpacity(2000, threshold, false)).toBe(1);
  });

  test('con reduce motion cambia de una en el umbral', () => {
    expect(topBarOpacity(threshold - 1, threshold, true)).toBe(0);
    expect(topBarOpacity(threshold, threshold, true)).toBe(1);
  });
});
