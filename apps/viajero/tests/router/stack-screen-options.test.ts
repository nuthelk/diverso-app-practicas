import { rootScreenOptions, stackScreenOptions } from '@/router/AppNavigation';
import { screenOptions } from '@/ui/theme';

/**
 * Opciones de cada pantalla del Stack raíz. La ficha del plan (`plan/[id]`) es un `transparentModal`
 * donde hay *container transform* (T10, D-a) y una card con fundido en iOS (plan B de R1); el resto
 * son cards explícitas, porque una ruta sin `presentation` empujada sobre un modal se presenta como
 * modal (y Expo Router avisa) — checkout desde la ficha tiene que verse como pantalla normal.
 */

const PAGE = '#F2F5F2';

describe('stackScreenOptions', () => {
  it('en Android la ficha es un transparentModal sin animación nativa ni gesto, con fondo transparente', () => {
    expect(stackScreenOptions('plan/[id]', PAGE, 'android')).toMatchObject({
      headerShown: false,
      presentation: 'transparentModal',
      animation: 'none',
      gestureEnabled: false,
      contentStyle: { backgroundColor: 'transparent' },
    });
  });

  it('en iOS la ficha es una card con fundido nativo y el fondo de la página', () => {
    expect(stackScreenOptions('plan/[id]', PAGE, 'ios')).toMatchObject({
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

  it('la ficha como PRIMERA de la pila (enlace directo en frío, recarga web) es una card con el fondo de la página', () => {
    // Sin nada debajo un `transparentModal` no tiene qué dejar ver: Expo Router lo pinta como card y avisa
    // («uses presentation "transparentModal" but is the first screen in its native stack»).
    for (const os of ['android', 'web'] as const) {
      expect(stackScreenOptions('plan/[id]', PAGE, os, { first: true })).toMatchObject({
        presentation: 'card',
        animation: 'none',
        contentStyle: { backgroundColor: PAGE },
      });
    }
    expect(stackScreenOptions('plan/[id]', PAGE, 'android', { first: false })).toMatchObject({ presentation: 'transparentModal' });
  });
});

describe('rootScreenOptions (lo que recibe el Stack raíz)', () => {
  /** La `navigation` de una pantalla: su stack con estas rutas. */
  const navigationWith = (keys: string[]) => ({ getState: () => ({ routes: keys.map((key) => ({ key })) }) });

  it('sabe si la ficha es la primera de su pila', () => {
    const options = rootScreenOptions(PAGE, 'android');
    expect(options({ route: { key: 'plan-1', name: 'plan/[id]' }, navigation: navigationWith(['plan-1']) })).toMatchObject({ presentation: 'card' });
    expect(options({ route: { key: 'plan-1', name: 'plan/[id]' }, navigation: navigationWith(['tabs', 'plan-1']) })).toMatchObject({
      presentation: 'transparentModal',
    });
    expect(options({ route: { key: 'login', name: 'login' }, navigation: navigationWith(['login']) })).toMatchObject({ presentation: 'card' });
  });
});
