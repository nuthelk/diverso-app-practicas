import {
  CARD_PHOTO_RADIUS,
  containerTransformFrame,
  forgetOrigin,
  forgetPlanPresentations,
  measureNow,
  peekOrigin,
  planPresentsWithTransform,
  planScreenOptions,
  planTransitionSupport,
  rememberOrigin,
  takeOrigin,
  visibleRect,
  type PlanOrigin,
} from '@/features/plan/plan-transition';

/**
 * El *container transform* de la tarjeta a la ficha (D-a): el almacén del origen entre pantallas, el
 * cuadro de la animación (función pura, la misma cuenta del mockup) y el corte por plataforma.
 */

/** La ventana y la tarjeta de carril del mockup (`FinalExplorar`, 390 × 844; foto 220 × 260 en (16, 300)). */
const WINDOW = { width: 390, height: 844 };
const CARD = { x: 16, y: 300, width: 220, height: 260 };
const HERO = { top: 0, height: 340 };

const origin = (planId: string, rect = CARD): PlanOrigin => ({ planId, rect, photoUri: 'https://fotos.test/penol.jpg', photo: null });

afterEach(forgetOrigin);

describe('containerTransformFrame', () => {
  it('con progreso 0 es el rectángulo de la tarjeta con radio 20', () => {
    const f = containerTransformFrame(CARD, WINDOW, HERO, 0);
    expect(f).toMatchObject({ x: 16, y: 300, width: 220, height: 260, borderRadius: CARD_PHOTO_RADIUS });
    expect(CARD_PHOTO_RADIUS).toBe(20);
  });

  it('con progreso 1 es la ventana entera, sin radio, escala 1 y sin traslación', () => {
    const f = containerTransformFrame(CARD, WINDOW, HERO, 1);
    expect(f).toEqual({ x: 0, y: 0, width: 390, height: 844, borderRadius: 0, translateX: 0, translateY: 0, scale: 1 });
  });

  it('escala y traslada como el mockup: s = máx(w/W, h/340) y el centro de la foto sobre el de la tarjeta', () => {
    const f = containerTransformFrame(CARD, WINDOW, HERO, 0);
    // s = máx(220/390, 260/340) = 0,7647; tx = 16 + 110 − 195·s = −23,12; ty = 300 + 130 − 170·s = 300.
    const s = 260 / 340;
    expect(f.scale).toBeCloseTo(s, 6);
    // La traslación es relativa al recorte (el contenido vive dentro de él).
    expect(f.x + f.translateX).toBeCloseTo(16 + 110 - 195 * s, 6);
    expect(f.y + f.translateY).toBeCloseTo(300, 6);
    expect(f.translateX).toBeCloseTo(-39.1176, 4);
    expect(f.translateY).toBeCloseTo(0, 6);
  });

  it('a mitad de camino interpola recorte, radio, escala y traslación (la curva la pone withTiming)', () => {
    const f = containerTransformFrame(CARD, WINDOW, HERO, 0.5);
    expect(f.x).toBeCloseTo(8, 6);
    expect(f.y).toBeCloseTo(150, 6);
    expect(f.width).toBeCloseTo(305, 6);
    expect(f.height).toBeCloseTo(552, 6);
    expect(f.borderRadius).toBeCloseTo(10, 6);
    expect(f.scale).toBeCloseTo((260 / 340 + 1) / 2, 6);
    expect(f.x + f.translateX).toBeCloseTo((16 + 110 - 195 * (260 / 340)) / 2, 6);
    expect(f.y + f.translateY).toBeCloseTo(150, 6);
  });

  it('la foto de la ficha cubre la tarjeta: escalada, sus bordes quedan por fuera del recorte', () => {
    const f = containerTransformFrame(CARD, WINDOW, HERO, 0);
    const left = f.x + f.translateX;
    const top = f.y + f.translateY;
    expect(left).toBeLessThanOrEqual(CARD.x);
    expect(left + WINDOW.width * f.scale).toBeGreaterThanOrEqual(CARD.x + CARD.width - 1e-9);
    expect(top).toBeLessThanOrEqual(CARD.y);
    expect(top + HERO.height * f.scale).toBeGreaterThanOrEqual(CARD.y + CARD.height - 1e-9);
  });

  it('una tarjeta cortada por el borde de la ventana: el recorte empieza en lo visible', () => {
    const f = containerTransformFrame({ ...CARD, y: -100 }, WINDOW, HERO, 0);
    expect(f).toMatchObject({ x: 16, y: 0, width: 220, height: 160 });
    // El contenido sigue centrado en la tarjeta entera (no en el pedazo visible).
    expect(f.y + f.translateY).toBeCloseTo(-100, 6);
  });

  it('desde la ficha scrolleada la foto parte de su rectángulo real (top negativo)', () => {
    const f = containerTransformFrame(CARD, WINDOW, { top: -150, height: 340 }, 0);
    const s = 260 / 340;
    // El centro de la foto (en y = −150 + 170 = 20) cae sobre el de la tarjeta (430).
    expect(f.y + f.translateY + 20 * f.scale).toBeCloseTo(430, 6);
    expect(f.scale).toBeCloseTo(s, 6);
    expect(containerTransformFrame(CARD, WINDOW, { top: -150, height: 340 }, 1)).toMatchObject({ scale: 1, translateX: 0, translateY: 0 });
  });
});

describe('visibleRect', () => {
  it('es la parte del rectángulo dentro de la ventana', () => {
    expect(visibleRect({ x: -10, y: 800, width: 100, height: 100 }, WINDOW)).toEqual({ x: 0, y: 800, width: 90, height: 44 });
    expect(visibleRect(CARD, WINDOW)).toEqual(CARD);
  });

  it('null si quedó fuera de la ventana', () => {
    expect(visibleRect({ x: 0, y: 900, width: 100, height: 100 }, WINDOW)).toBeNull();
    expect(visibleRect({ x: 0, y: -100, width: 100, height: 100 }, WINDOW)).toBeNull();
  });
});

describe('almacén del origen (como `between-screens`)', () => {
  it('se consume una sola vez', () => {
    rememberOrigin(origin('plan-1'));
    expect(takeOrigin('plan-1')).toEqual(origin('plan-1'));
    expect(takeOrigin('plan-1')).toBeNull();
  });

  it('solo lo toma la ficha del mismo plan (y otra ficha lo descarta)', () => {
    rememberOrigin(origin('plan-1'));
    expect(takeOrigin('plan-2')).toBeNull();
    expect(takeOrigin('plan-1')).toBeNull();
  });

  it('forgetOrigin lo olvida', () => {
    rememberOrigin(origin('plan-1'));
    forgetOrigin();
    expect(takeOrigin('plan-1')).toBeNull();
  });
});

describe('measureNow', () => {
  it('mide con measureInWindow cuando responde en el acto (Fabric)', () => {
    const node = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(16, 300, 220, 260) };
    expect(measureNow(node)).toEqual(CARD);
  });

  it('si measureInWindow es asíncrono (web), usa getBoundingClientRect', () => {
    const node = {
      measureInWindow: jest.fn(),
      getBoundingClientRect: () => ({ left: 16, top: 300, width: 220, height: 260 }),
    };
    expect(measureNow(node)).toEqual(CARD);
  });

  it('null sin nodo, sin respuesta o con un tamaño vacío', () => {
    expect(measureNow(null)).toBeNull();
    expect(measureNow({ measureInWindow: jest.fn() })).toBeNull();
    expect(measureNow({ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, 0, 0, 0) })).toBeNull();
  });
});

describe('corte por plataforma (un solo lugar)', () => {
  it('Android: transform y vuelta animada del «atrás» del usuario (botón y back de Android)', () => {
    expect(planTransitionSupport('android')).toEqual({ transform: true, animatedReturn: true });
  });

  it('web: transform al entrar; la vuelta es instantánea (el atrás del navegador no espera animaciones)', () => {
    expect(planTransitionSupport('web')).toEqual({ transform: true, animatedReturn: false });
  });

  it('iOS (plan B, R1 sin validar): ni transform ni vuelta interceptada; entra con la entrada por defecto', () => {
    expect(planTransitionSupport('ios')).toEqual({ transform: false, animatedReturn: false });
  });

  it('abierta desde una tarjeta la ficha es un transparentModal sin animación nativa ni gesto, con fondo transparente', () => {
    for (const os of ['android', 'web'] as const) {
      expect(planScreenOptions(os, { withTransform: true })).toEqual({
        presentation: 'transparentModal',
        animation: 'none',
        gestureEnabled: false,
        contentStyle: { backgroundColor: 'transparent' },
      });
    }
  });

  it('sin tarjeta (enlace directo, comparador, reservas, recarga) es una card con fundido nativo, como el plan B', () => {
    for (const os of ['android', 'web'] as const) {
      expect(planScreenOptions(os)).toEqual({ presentation: 'card', animation: 'fade', animationDuration: 320 });
      expect(planScreenOptions(os, { withTransform: false })).toEqual({ presentation: 'card', animation: 'fade', animationDuration: 320 });
    }
  });

  it('en iOS es una card normal con fundido nativo (sin transparentModal), aunque venga de una tarjeta', () => {
    expect(planScreenOptions('ios')).toEqual({ presentation: 'card', animation: 'fade', animationDuration: 320 });
    expect(planScreenOptions('ios', { withTransform: true })).toEqual({ presentation: 'card', animation: 'fade', animationDuration: 320 });
  });
});

describe('presentación de cada ficha: se decide UNA vez por instancia de la ruta', () => {
  afterEach(forgetPlanPresentations);

  it('peekOrigin mira el origen pendiente sin consumirlo', () => {
    rememberOrigin(origin('plan-1'));
    expect(peekOrigin('plan-1')).toEqual(origin('plan-1'));
    expect(peekOrigin('plan-2')).toBeNull();
    expect(takeOrigin('plan-1')).toEqual(origin('plan-1'));
    expect(peekOrigin('plan-1')).toBeNull();
  });

  it('con un origen pendiente para ese plan (se abrió desde una tarjeta) va con transform, sin consumirlo', () => {
    rememberOrigin(origin('plan-1'));
    expect(planPresentsWithTransform('route-a', 'plan-1', 'android')).toBe(true);
    expect(takeOrigin('plan-1')).toEqual(origin('plan-1'));
  });

  it('sin origen, o con el de otro plan, va sin transform', () => {
    expect(planPresentsWithTransform('route-a', 'plan-1', 'android')).toBe(false);
    rememberOrigin(origin('plan-2'));
    expect(planPresentsWithTransform('route-b', 'plan-1', 'android')).toBe(false);
  });

  it('la decisión queda FIJA para esa instancia aunque las opciones se re-evalúen (react-native-screens no la re-presenta)', () => {
    rememberOrigin(origin('plan-1'));
    expect(planPresentsWithTransform('route-a', 'plan-1', 'android')).toBe(true);
    // La ficha se monta y consume el origen; las opciones se vuelven a pedir.
    takeOrigin('plan-1');
    expect(planPresentsWithTransform('route-a', 'plan-1', 'android')).toBe(true);
    expect(planPresentsWithTransform('route-a', 'plan-1', 'android')).toBe(true);

    // Y al revés: decidida sin origen, uno que llegue después no la cambia.
    expect(planPresentsWithTransform('route-b', 'plan-1', 'android')).toBe(false);
    rememberOrigin(origin('plan-1'));
    expect(planPresentsWithTransform('route-b', 'plan-1', 'android')).toBe(false);
    // Una instancia nueva sí decide con ese origen.
    expect(planPresentsWithTransform('route-c', 'plan-1', 'android')).toBe(true);
  });

  it('en iOS (plan B) nunca, aunque haya origen', () => {
    rememberOrigin(origin('plan-1'));
    expect(planPresentsWithTransform('route-a', 'plan-1', 'ios')).toBe(false);
  });
});
