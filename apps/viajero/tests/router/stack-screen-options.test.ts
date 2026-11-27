import { forgetOrigin, forgetPlanPresentations, rememberOrigin, takeOrigin } from '@/features/plan/plan-transition';
import { rootScreenOptions, stackScreenOptions } from '@/router/AppNavigation';
import { screenOptions } from '@/ui/theme';

/**
 * Opciones de cada pantalla del Stack raíz. La ficha del plan (`plan/[id]`) abierta desde una tarjeta
 * es un `transparentModal` donde hay *container transform* (T10, D-a); sin tarjeta (enlace directo,
 * comparador, reservas, recarga) y en iOS (plan B de R1), una card con fundido. El resto son cards
 * explícitas, porque una ruta sin `presentation` empujada sobre un modal se presenta como modal (y
 * Expo Router avisa): checkout desde la ficha tiene que verse como pantalla normal.
 */

const PAGE = '#F2F5F2';

afterEach(() => {
  forgetOrigin();
  forgetPlanPresentations();
});

describe('stackScreenOptions', () => {
  it('en Android la ficha abierta desde una tarjeta es un transparentModal sin animación nativa ni gesto, con fondo transparente', () => {
    expect(stackScreenOptions('plan/[id]', PAGE, 'android', { withTransform: true })).toMatchObject({
      headerShown: false,
      presentation: 'transparentModal',
      animation: 'none',
      gestureEnabled: false,
      contentStyle: { backgroundColor: 'transparent' },
    });
  });

  it('sin tarjeta, y en iOS siempre, la ficha es una card con fundido nativo y el fondo de la página', () => {
    expect(stackScreenOptions('plan/[id]', PAGE, 'android')).toMatchObject({ presentation: 'card', animation: 'fade', contentStyle: { backgroundColor: PAGE } });
    expect(stackScreenOptions('plan/[id]', PAGE, 'ios', { withTransform: true })).toMatchObject({
      presentation: 'card',
      animation: 'fade',
      contentStyle: { backgroundColor: PAGE },
    });
  });

  it('checkout (y las demás) son cards con el eje compartido y el fondo de la página', () => {
    for (const os of ['android', 'ios', 'web'] as const) {
      expect(stackScreenOptions('checkout/[planId]/[fechaId]', PAGE, os)).toEqual({
        headerShown: false,
        contentStyle: { backgroundColor: PAGE },
        presentation: 'card',
        ...screenOptions.sharedAxisX,
      });
    }
  });

  it('las rutas con transición propia la conservan', () => {
    expect(stackScreenOptions('login', PAGE, 'android')).toMatchObject({ presentation: 'card', ...screenOptions.fadeThrough });
    expect(stackScreenOptions('consentimiento', PAGE, 'android')).toMatchObject({ gestureEnabled: false });
    expect(stackScreenOptions('reserva/[bookingId]', PAGE, 'android')).toMatchObject(screenOptions.zoomIn);
  });
});

describe('rootScreenOptions (lo que recibe el Stack raíz)', () => {
  const origin = { planId: 'p1', rect: { x: 16, y: 300, width: 220, height: 260 }, photoUri: null, photo: null };
  /** Una `navigation` que no se puede leer: las opciones no consultan el estado durante el render. */
  const navigation = {
    getState: () => {
      throw new Error('navigation.getState() durante el render');
    },
  };
  const planRoute = (key: string) => ({ key, name: 'plan/[id]', params: { id: 'p1' } });

  it('la ficha abierta desde una tarjeta (con origen pendiente) va como transparentModal; sin origen, como card', () => {
    const options = rootScreenOptions(PAGE, 'android');
    rememberOrigin(origin);
    expect(options({ route: planRoute('plan-a'), navigation })).toMatchObject({ presentation: 'transparentModal' });

    forgetOrigin();
    expect(options({ route: planRoute('plan-b'), navigation })).toMatchObject({ presentation: 'card', animation: 'fade' });
    expect(options({ route: { key: 'login', name: 'login' }, navigation })).toMatchObject({ presentation: 'card' });
  });

  it('la presentación de cada instancia queda fija aunque las opciones se re-evalúen después de `takeOrigin`', () => {
    const options = rootScreenOptions(PAGE, 'android');
    rememberOrigin(origin);
    expect(options({ route: planRoute('plan-a'), navigation })).toMatchObject({ presentation: 'transparentModal' });

    // La ficha se monta y consume el origen; el Stack vuelve a pedir las opciones (foco, checkout encima, atrás…).
    takeOrigin('p1');
    for (let i = 0; i < 3; i++) {
      expect(options({ route: planRoute('plan-a'), navigation })).toMatchObject({ presentation: 'transparentModal' });
    }
  });

  it('en iOS (plan B) la ficha es siempre una card', () => {
    rememberOrigin(origin);
    expect(rootScreenOptions(PAGE, 'ios')({ route: planRoute('plan-a'), navigation })).toMatchObject({ presentation: 'card' });
  });
});
