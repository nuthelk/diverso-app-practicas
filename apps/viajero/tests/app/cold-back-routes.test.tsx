import { router } from 'expo-router';
import { act } from 'expo-router/testing-library';
import { BackHandler } from 'react-native';

import { AppRoutes } from '@/router';

import { settle, startApp } from '../support/app';
import { FakeAuth } from '../support/fake-auth';
import { testDependencies } from '../support/test-dependencies';

/**
 * El back de Android en una pantalla de pila abierta por enlace directo (en frío, sin historial):
 * sin nadie que lo atienda, Android cierra la app. Con el router REAL (`renderRouter`), como la ficha
 * del plan (T10, `plan-transition-routes.test.tsx`): sin historial hace lo de «Volver» (`safeGoBack`
 * a la raíz lógica de la pantalla); con historial lo atiende el navegador. Los repositorios son
 * dobles vacíos: cada pantalla queda en su estado de error, que también tiene que volver.
 */

/** El back de Android: como `BackHandler`, del último que escucha al primero, hasta que uno lo atienda. */
type BackListener = Parameters<typeof BackHandler.addEventListener>[1];
const backListeners: BackListener[] = [];
function pressAndroidBack(): boolean {
  for (const listener of [...backListeners].reverse()) if (listener({} as Parameters<BackListener>[0])) return true;
  return false;
}

async function navigate(action: () => void) {
  await act(async () => action());
  await settle();
}

/** Aprieta el back de Android y devuelve si alguien lo atendió (false: Android cerraría la app). */
async function androidBack(): Promise<boolean> {
  let handled = false;
  await act(async () => {
    handled = pressAndroidBack();
  });
  await settle();
  return handled;
}

beforeEach(() => {
  backListeners.length = 0;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    backListeners.push(listener);
    return { remove: () => void backListeners.splice(backListeners.indexOf(listener), 1) };
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('en frío (enlace directo, sin historial) el back de Android va a la raíz de la pantalla', () => {
  test.each([
    ['la agencia', AppRoutes.agency('a1'), '/agencias'],
    ['los planes de la agencia', AppRoutes.agencyPlans('a1'), '/agencia/a1'],
    ['las reseñas de la agencia', AppRoutes.agencyReviews('a1'), '/agencia/a1'],
    ['los planes de una sección', AppRoutes.planSection('weekend'), '/'],
    ['el comparador', AppRoutes.comparePlans(['p1', 'p2']), '/'],
    ['el checkout', AppRoutes.checkout('p1', 'd1'), '/plan/p1'],
    ['el resultado del pago (vuelta de Wompi)', AppRoutes.paymentForTransaction('tx-1'), '/reservas'],
    ['la confirmación de una reserva', AppRoutes.booking('res-1'), '/reservas'],
    ['el detalle de una reserva', AppRoutes.bookingDetail('res-1'), '/reservas'],
    ['la reseña', AppRoutes.review('res-1'), '/reservas'],
    ['un documento legal', AppRoutes.legal('privacidad'), '/'],
    ['una página que no existe', '/no-existe', '/'],
  ])('%s (%s) → %s', async (_name, url, root) => {
    const r = await startApp(url);
    expect(r.getPathname()).toBe(url.split('?')[0]);
    expect(router.canGoBack()).toBe(false);

    expect(await androidBack()).toBe(true);
    expect(r.getPathname()).toBe(root);
  });

  test('«Crea tu cuenta» sin sesión (/registro) → el login', async () => {
    const r = await startApp(AppRoutes.signUp, testDependencies({ auth: new FakeAuth({ userId: null }) }));
    expect(r.getPathname()).toBe('/registro');
    expect(router.canGoBack()).toBe(false);

    expect(await androidBack()).toBe(true);
    expect(r.getPathname()).toBe('/login');
  });
});

describe('con historial el back de Android lo atiende el navegador: vuelve a la pantalla anterior', () => {
  test.each([
    ['la agencia', AppRoutes.agency('a1')],
    ['los planes de la agencia', AppRoutes.agencyPlans('a1')],
    ['las reseñas de la agencia', AppRoutes.agencyReviews('a1')],
    ['los planes de una sección', AppRoutes.planSection('weekend')],
    ['el comparador', AppRoutes.comparePlans(['p1', 'p2'])],
    ['el checkout', AppRoutes.checkout('p1', 'd1')],
    ['la reseña', AppRoutes.review('res-1')],
    ['un documento legal', AppRoutes.legal('privacidad')],
  ])('%s, empujada desde Perfil', async (_name, url) => {
    const r = await startApp(AppRoutes.profile);
    await navigate(() => router.push(url as never));
    expect(r.getPathname()).toBe(url.split('?')[0]);

    expect(await androidBack()).toBe(true);
    expect(r.getPathname()).toBe('/perfil');
  });
});
