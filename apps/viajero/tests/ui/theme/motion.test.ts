import { ReduceMotion } from 'react-native-reanimated';

import {
  Easings,
  Entrances,
  PlanOpen,
  PressScale,
  SnackbarDurations,
  Stagger,
  Timings,
  easingFor,
  pressScaleFor,
  pressTimingFor,
  staggerDelay,
  timingConfig,
} from '@/ui/theme';

/**
 * Movimiento Niebla (S2): curvas y duraciones copiadas de los `<style>` de los mockups
 * (`odd/diseno/niebla/Final*.dc.html`). Las animaciones de tiempo usan `withTiming` +
 * `Easing.bezier` con los MISMOS puntos del CSS, incluido el rebase (y > 1) de los «resortes» (D-g).
 */
describe('curvas (cubic-bezier del mockup)', () => {
  it('cada curva con sus cuatro puntos', () => {
    expect(Easings).toEqual({
      emphasized: [0.2, 0, 0, 1],
      segmented: [0.3, 1.25, 0.5, 1],
      sheet: [0.3, 1.2, 0.5, 1],
      dateSheet: [0.3, 1.12, 0.5, 1],
      pop: [0.3, 1.6, 0.5, 1],
      fan: [0.3, 1.3, 0.5, 1],
      fanLift: [0.5, 0, 0.2, 1],
      ease: [0.25, 0.1, 0.25, 1],
      easeOut: [0, 0, 0.58, 1],
      easeInOut: [0.42, 0, 0.58, 1],
      linear: [0, 0, 1, 1],
    });
  });

  it('`linear` es la identidad (el arco del pago gira a velocidad constante)', () => {
    const fn = easingFor('linear').factory();
    for (const t of [0, 0.25, 0.5, 0.9, 1]) expect(fn(t)).toBeCloseTo(t, 5);
  });

  it('x de los puntos de control dentro de [0, 1] (lo que exige un cubic-bezier)', () => {
    for (const [x1, , x2] of Object.values(Easings)) {
      expect([x1 >= 0 && x1 <= 1, x2 >= 0 && x2 <= 1]).toEqual([true, true]);
    }
  });

  it('las de resorte se pasan del final y vuelven (rebase); la enfática no', () => {
    const sample = (name: keyof typeof Easings) => {
      const fn = easingFor(name).factory();
      return Array.from({ length: 101 }, (_, i) => fn(i / 100));
    };
    for (const spring of ['segmented', 'sheet', 'dateSheet', 'pop', 'fan'] as const) {
      const values = sample(spring);
      expect([spring, Math.max(...values) > 1]).toEqual([spring, true]);
      expect(values[100]).toBeCloseTo(1, 5);
    }
    expect(Math.max(...sample('emphasized'))).toBeLessThanOrEqual(1 + 1e-9);
    // El pop del check rebota más que la hoja: (.3, 1.6) contra (.3, 1.2).
    expect(Math.max(...sample('pop'))).toBeGreaterThan(Math.max(...sample('sheet')));
  });
});

describe('duraciones', () => {
  it('cada animación con su duración y su curva', () => {
    expect(Timings).toEqual({
      segmented: { duration: 420, easing: 'segmented' },
      sheet: { duration: 520, easing: 'sheet' },
      dateSheet: { duration: 460, easing: 'dateSheet' },
      checkPop: { duration: 620, easing: 'pop' },
      starPop: { duration: 260, easing: 'pop' },
      menu: { duration: 260, easing: 'sheet' },
      avatarPop: { duration: 420, easing: 'sheet' },
      fanEnter: { duration: 900, easing: 'fan' },
      fanSpread: { duration: 420, easing: 'fan' },
      fanGather: { duration: 700, easing: 'fanLift' },
      fanCenter: { duration: 700, easing: 'emphasized' },
      loginFormOut: { duration: 420, easing: 'emphasized' },
      loginFormFade: { duration: 320, easing: 'ease' },
      containerTransform: { duration: 300, easing: 'emphasized' },
      scrim: { duration: 240, easing: 'emphasized' },
      dim: { duration: 260, easing: 'emphasized' },
      planRise: { duration: 260, easing: 'emphasized' },
      planRiseOut: { duration: 150, easing: 'emphasized' },
      planGlassIn: { duration: 150, easing: 'ease' },
      planGlassOut: { duration: 75, easing: 'ease' },
      chip: { duration: 220, easing: 'emphasized' },
      pressCard: { duration: 160, easing: 'emphasized' },
      pressCta: { duration: 140, easing: 'ease' },
      pressChip: { duration: 120, easing: 'ease' },
      color: { duration: 200, easing: 'ease' },
      fieldFocus: { duration: 160, easing: 'ease' },
      reducedFade: { duration: 150, easing: 'ease' },
      dateFlash: { duration: 600, easing: 'easeOut' },
      checkRing: { duration: 900, easing: 'emphasized' },
      checkTick: { duration: 360, easing: 'emphasized' },
      paymentSpin: { duration: 1100, easing: 'linear' },
      paymentPulse: { duration: 800, easing: 'easeInOut' },
      installSweep: { duration: 1400, easing: 'easeInOut' },
      snackbarIn: { duration: 300, easing: 'emphasized' },
      snackbarOut: { duration: 460, easing: 'emphasized' },
      noticeCollapse: { duration: 320, easing: 'emphasized' },
      starColor: { duration: 160, easing: 'ease' },
      ratingLabel: { duration: 220, easing: 'easeOut' },
      statusColor: { duration: 300, easing: 'ease' },
    });
  });

  describe('tarjeta → ficha (L28: ~37 % más corta que en T10)', () => {
    /** Lo que medía cada pieza de la apertura en T10 (D-a, L13 i). */
    const T10 = {
      containerTransform: 480,
      dim: 420,
      planRise: 420,
      planRiseOut: 240,
      planGlassIn: 240,
      planGlassOut: 120,
      sheetDelay: 200,
      barDelay: 280,
      glassDelay: 300,
    } as const;
    const now = {
      containerTransform: Timings.containerTransform.duration,
      dim: Timings.dim.duration,
      planRise: Timings.planRise.duration,
      planRiseOut: Timings.planRiseOut.duration,
      planGlassIn: Timings.planGlassIn.duration,
      planGlassOut: Timings.planGlassOut.duration,
      sheetDelay: PlanOpen.sheetDelay,
      barDelay: PlanOpen.barDelay,
      glassDelay: PlanOpen.glassDelay,
    };

    it('la foto crece en 300 ms, la lista se apaga en 260; hoja, barra y botones entran a los 120, 170 y 190', () => {
      expect(PlanOpen).toEqual({ sheetDelay: 120, barDelay: 170, glassDelay: 190, photoWait: 120 });
    });

    it('a la foto de la ficha se la espera a lo sumo 120 ms antes de crecer (menos que la presión de la tarjeta, 160)', () => {
      expect(PlanOpen.photoWait).toBeLessThan(Timings.pressCard.duration);
    });

    it('cada pieza dura entre un 35 y un 40 % menos que en T10', () => {
      for (const [name, before] of Object.entries(T10)) {
        const ratio = now[name as keyof typeof now] / before;
        expect([name, ratio >= 0.6 && ratio <= 0.65]).toEqual([name, true]);
      }
    });

    it('la misma familia de curvas: lo que se mueve, enfática; la opacidad de los botones, `ease`', () => {
      for (const token of [Timings.containerTransform, Timings.dim, Timings.planRise, Timings.planRiseOut]) {
        expect(token.easing).toBe('emphasized');
      }
      expect([Timings.planGlassIn.easing, Timings.planGlassOut.easing]).toEqual(['ease', 'ease']);
    });

    it('toda la apertura termina antes de 450 ms (antes, 700: la barra entraba a los 280 y duraba 420)', () => {
      const ends = [
        Timings.containerTransform.duration,
        Timings.dim.duration,
        PlanOpen.sheetDelay + Timings.planRise.duration,
        PlanOpen.barDelay + Timings.planRise.duration,
        PlanOpen.glassDelay + Timings.planGlassIn.duration,
      ];
      expect(Math.max(...ends)).toBeLessThan(450);
    });
  });

  it('snackbar: entra en el 8 % y sale en el último 12 % de los 3,8 s de `frdSnack`', () => {
    expect(Timings.snackbarIn.duration).toBeCloseTo(SnackbarDurations.long * 0.08, -1);
    expect(Timings.snackbarOut.duration).toBeCloseTo(SnackbarDurations.long * 0.12, -1);
  });

  it('entradas: opacidad + desplazamiento de 12–18 px en 420–760 ms', () => {
    expect(Entrances).toEqual({
      explore: { duration: 640, distance: 18 },
      list: { duration: 420, distance: 12 },
      agencies: { duration: 480, distance: 14 },
      form: { duration: 560, distance: 14 },
      confirmation: { duration: 620, distance: 16 },
      login: { duration: 760, distance: 16 },
      sideways: { duration: 420, distance: 18 },
    });
    for (const { duration, distance } of Object.values(Entrances)) {
      expect(duration).toBeGreaterThanOrEqual(420);
      expect(duration).toBeLessThanOrEqual(760);
      expect(distance).toBeGreaterThanOrEqual(12);
      expect(distance).toBeLessThanOrEqual(18);
    }
  });

  it('snackbar: 3,2 s (perfil) y 3,8 s (cancelar reserva)', () => {
    expect(SnackbarDurations).toEqual({ short: 3200, long: 3800 });
  });
});

describe('escalonado', () => {
  it('60 ms por ítem (50 en listas densas), con tope en el quinto', () => {
    expect(Stagger).toEqual({ step: 60, tightStep: 50, maxSteps: 5 });
    expect([0, 1, 2, 5, 6, 20].map((i) => staggerDelay(i, false))).toEqual([0, 60, 120, 300, 300, 300]);
    expect(staggerDelay(3, false, Stagger.tightStep)).toBe(150);
    expect(staggerDelay(-1, false)).toBe(0);
  });

  it('con reduce motion no hay demora', () => {
    expect([0, 1, 4, 9].map((i) => staggerDelay(i, true))).toEqual([0, 0, 0, 0]);
  });
});

describe('presión', () => {
  it('escala al presionar: carriles .97, listas .985, chips .96, CTA .98', () => {
    expect(PressScale).toEqual({ rail: 0.97, list: 0.985, chip: 0.96, cta: 0.98 });
    expect(pressScaleFor('rail', false)).toBe(0.97);
  });

  it('con reduce motion no se escala (transformación → nada)', () => {
    expect(pressScaleFor('rail', true)).toBe(1);
    expect(pressScaleFor('cta', true)).toBe(1);
  });

  it('cada tipo con su tiempo: tarjetas 160 enfática, CTA 140 y chips 120 con `ease`', () => {
    expect(pressTimingFor('rail')).toEqual({ duration: 160, easing: 'emphasized' });
    expect(pressTimingFor('list')).toEqual({ duration: 160, easing: 'emphasized' });
    expect(pressTimingFor('cta')).toEqual({ duration: 140, easing: 'ease' });
    expect(pressTimingFor('chip')).toEqual({ duration: 120, easing: 'ease' });
  });
});

describe('timingConfig (para withTiming)', () => {
  it('duración y curva del token; reduceMotion lo decide la app, no Reanimated', () => {
    const config = timingConfig(Timings.segmented, false);
    expect(config.duration).toBe(420);
    expect(config.reduceMotion).toBe(ReduceMotion.Never);
    const easing = config.easing as ReturnType<typeof easingFor>;
    const reference = easingFor('segmented').factory();
    expect(easing.factory()(0.6)).toBeCloseTo(reference(0.6), 10);
  });

  it('con reduce motion la duración es 0 (salta al final)', () => {
    expect(timingConfig(Timings.sheet, true).duration).toBe(0);
    expect(timingConfig(Timings.checkPop, true).duration).toBe(0);
  });
});
