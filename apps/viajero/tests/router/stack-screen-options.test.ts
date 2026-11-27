import { stackScreenOptions } from '@/router/AppNavigation';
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
});
