import { Curves, Durations, screenOptions } from '@/ui/theme';

/** Lo que queda del movimiento de la app anterior (§3.9): el stack nativo y el pulso del esqueleto. */
describe('transiciones del stack nativo', () => {
  it('opciones para Expo Router (native-stack)', () => {
    expect(screenOptions.sharedAxisX).toEqual({
      animation: 'slide_from_right',
      animationDuration: 380,
    });
    expect(screenOptions.fadeThrough).toEqual({ animation: 'fade', animationDuration: 320 });
    expect(screenOptions.zoomIn).toEqual({ animation: 'fade', animationDuration: 440 });
  });
});

describe('pulso del esqueleto', () => {
  it('easeInOut como cubic-bezier y 1100 ms por tramo', () => {
    expect(Curves.easeInOut.points).toEqual([0.42, 0.0, 0.58, 1.0]);
    expect(Curves.easeInOut.fn(0)).toBeCloseTo(0, 5);
    expect(Curves.easeInOut.fn(1)).toBeCloseTo(1, 5);
    expect(Durations).toEqual({ skeleton: 1100 });
  });
});
