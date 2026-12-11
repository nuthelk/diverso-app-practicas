import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { BackHandler } from 'react-native';
import * as Reanimated from 'react-native-reanimated';

import { ExperienceCategory, localDate, Plan, PlanDate, PlanStatus } from '@/core';
import { goTo } from '@/features/checkout/navigation/go-to';
import { forgetPlanPreview, rememberPlanPreview } from '@/features/plan/model/plan-preview';
import { forgetOrigin, forgetPlanPresentations, rememberOrigin, type PlanTransitionSupport } from '@/features/plan/navigation/plan-transition';
import { AppRoutes } from '@/router';

import { settle, startApp, visibleScreen } from '../support/app';
import { FakeCatalogRepository, FakeReviews } from '../support/fake-catalog-repository';
import { testDependencies } from '../support/test-dependencies';

/** Android: la ficha hace su vuelta animada (en Jest el sistema operativo es iOS). */
let mockSupport: PlanTransitionSupport = { transform: true, animatedReturn: true };
jest.mock('@/features/plan/navigation/plan-transition', () => ({
  ...jest.requireActual('@/features/plan/navigation/plan-transition'),
  planTransitionSupport: () => mockSupport,
}));

/**
 * La vuelta animada de la ficha (T10) con la navegación REAL (`renderRouter`): intercepta solo el
 * «atrás» del usuario sobre la ficha enfocada (botón «Volver» y back de Android). Lo demás que la saca
 * de la pila pasa en el acto: el pago de prueba de punta a punta terminaba en Explorar porque la vuelta
 * frenaba el `dismissAll` de `goTo` y lo despachaba DESPUÉS del `replace` a `/reserva/:id`.
 */

const plan = () =>
  new Plan({
    id: 'p1',
    agencyId: 'a1',
    title: 'Cascadas de San Rafael',
    destination: 'San Rafael',
    category: ExperienceCategory.nature,
    priceCop: 159000,
    status: PlanStatus.published,
    dates: [new PlanDate({ id: 'd1', planId: 'p1', date: localDate(2030, 11, 29), totalSpots: 20, availableSpots: 14 })],
  });

/** El back de Android: como `BackHandler`, del último que escucha al primero, hasta que uno lo atienda. */
type BackListener = Parameters<typeof BackHandler.addEventListener>[1];
const backListeners: BackListener[] = [];
function pressAndroidBack(): boolean {
  for (const listener of [...backListeners].reverse()) if (listener({} as Parameters<BackListener>[0])) return true;
  return false;
}

/**
 * Las animaciones de salida (`withTiming` hacia 0 con callback) quedan en pausa hasta `finishExits`:
 * así se ve que la navegación espera a la animación. El resto termina en el acto, como en el mock.
 */
let pausedExits: ((finished: boolean) => void)[] = [];
async function finishExits() {
  const callbacks = pausedExits;
  pausedExits = [];
  await act(async () => {
    for (const callback of callbacks) callback(true);
  });
  await settle();
}

async function openApp(url = '/') {
  const catalog = new FakeCatalogRepository({ plans: [plan()], details: { p1: plan() } });
  return startApp(url, testDependencies({ catalog, reviews: new FakeReviews() as never }));
}

async function navigate(action: () => void) {
  await act(async () => action());
  await settle();
}

/**
 * Abre la ficha de p1 como lo hace una tarjeta: `openPlan` deja el plan de la tarjeta (L28) y el origen
 * y empuja la ruta (en Jest `measureInWindow` no responde, así que se dejan a mano). Sin origen la
 * ficha es una card.
 */
async function openFromCard() {
  await navigate(() => {
    rememberPlanPreview(plan());
    rememberOrigin({ planId: 'p1', rect: { x: 16, y: 300, width: 220, height: 260 }, photo: null });
    router.push(AppRoutes.plan('p1') as never);
  });
}

beforeEach(() => {
  mockSupport = { transform: true, animatedReturn: true };
  backListeners.length = 0;
  pausedExits = [];
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    backListeners.push(listener);
    return { remove: () => void backListeners.splice(backListeners.indexOf(listener), 1) };
  });
  const realWithTiming = Reanimated.withTiming;
  jest.spyOn(Reanimated, 'withTiming').mockImplementation(((value: number, config?: unknown, callback?: (finished: boolean) => void) => {
    if (value === 0 && callback) {
      pausedExits.push(callback);
      return value;
    }
    return realWithTiming(value as never, config as never, callback as never);
  }) as typeof Reanimated.withTiming);
});
afterEach(() => {
  forgetOrigin();
  forgetPlanPreview();
  // Cada prueba arma otra app y las claves de ruta se repiten (`plan/[id]:0-1`): sin esto valdría la
  // presentación decidida en la prueba anterior.
  forgetPlanPresentations();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('lo que saca a la ficha de la pila sin ser «atrás» pasa en el acto', () => {
  test('pestañas → ficha → checkout → goTo(/reserva/abc): termina en /reserva/abc (no en Explorar)', async () => {
    const r = await openApp();
    await openFromCard();
    await navigate(() => router.push(AppRoutes.checkout('p1', 'd1') as never));
    expect(r.getPathname()).toBe('/checkout/p1/d1');

    await navigate(() => goTo(router, AppRoutes.booking('abc')));
    await finishExits();

    expect(r.getPathname()).toBe('/reserva/abc');
    expect(router.canGoBack()).toBe(false);
  });

  test('con checkout encima, el back de Android vuelve a la ficha sin animar (no es la enfocada)', async () => {
    const r = await openApp();
    await openFromCard();
    await navigate(() => router.push(AppRoutes.checkout('p1', 'd1') as never));

    await act(async () => {
      pressAndroidBack();
    });
    await settle();

    expect(r.getPathname()).toBe('/plan/p1');
    expect(pausedExits).toHaveLength(0);
  });
});

describe('el «atrás» del usuario sobre la ficha sigue animando y vuelve a la lista', () => {
  test('«Volver» espera la animación de salida y después vuelve a Explorar', async () => {
    const r = await openApp();
    await openFromCard();
    expect(r.getPathname()).toBe('/plan/p1');

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    await settle();
    // Saliendo: la ficha sigue ahí mientras corre la animación.
    expect(pausedExits.length).toBeGreaterThan(0);
    expect(r.getPathname()).toBe('/plan/p1');

    await finishExits();
    expect(r.getPathname()).toBe('/');
    expect(visibleScreen('PlanDetailView')).toBeNull();
  });

  test('el back de Android sobre la ficha hace la misma vuelta', async () => {
    const r = await openApp();
    await openFromCard();

    let handled = false;
    await act(async () => {
      handled = pressAndroidBack();
    });
    await settle();
    expect(handled).toBe(true);
    expect(pausedExits.length).toBeGreaterThan(0);
    expect(r.getPathname()).toBe('/plan/p1');

    await finishExits();
    expect(r.getPathname()).toBe('/');
  });
});

describe('la presentación de la ficha con la navegación real', () => {
  /**
   * Lo que respondió `planPresentsWithTransform` en cada evaluación de las opciones, por ruta. Jest corre
   * como iOS: se le pide la respuesta de Android para ver el orden real (opciones antes que `takeOrigin`).
   */
  function recordPresentations() {
    const actual = jest.requireActual('@/features/plan/navigation/plan-transition') as typeof import('@/features/plan/navigation/plan-transition');
    const answers = new Map<string, boolean[]>();
    jest.spyOn(require('@/features/plan/navigation/plan-transition'), 'planPresentsWithTransform').mockImplementation((...args: unknown[]) => {
      const [routeKey, planId] = args as [string, string];
      const answer = actual.planPresentsWithTransform(routeKey, planId, 'android');
      answers.set(routeKey, [...(answers.get(routeKey) ?? []), answer]);
      return answer;
    });
    return answers;
  }

  test('desde una tarjeta: transparentModal decidido ANTES de que la ficha consuma el origen, y fijo toda su vida', async () => {
    const answers = recordPresentations();
    await openApp();
    await openFromCard();
    await navigate(() => router.push(AppRoutes.checkout('p1', 'd1') as never));
    await navigate(() => router.back());

    const forPlan = [...answers.values()];
    expect(forPlan).toHaveLength(1);
    // Se re-evaluó varias veces (al montar, con checkout encima, al volver) y siempre igual.
    expect(forPlan[0]!.length).toBeGreaterThan(1);
    expect(forPlan[0]!.every((answer) => answer)).toBe(true);
  });

  test('sin tarjeta (enlace directo en frío): card toda su vida', async () => {
    const answers = recordPresentations();
    await openApp(AppRoutes.plan('p1'));

    const forPlan = [...answers.values()];
    expect(forPlan).toHaveLength(1);
    expect(forPlan[0]!.every((answer) => !answer)).toBe(true);
  });
});

describe('sin tarjeta (enlace directo en frío, comparador, reservas): la ficha es una card', () => {
  test('/plan/:id en frío: «atrás» no espera animación (la card se va con su fundido nativo) y lleva a Explorar', async () => {
    const r = await openApp(AppRoutes.plan('p1'));
    expect(r.getPathname()).toBe('/plan/p1');
    expect(router.canGoBack()).toBe(false);

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    await settle();

    expect(pausedExits).toHaveLength(0);
    expect(r.getPathname()).toBe('/');
    expect(visibleScreen('CatalogView')).toBeOnTheScreen();
  });

  test('/plan/:id en frío: el back de Android lleva a Explorar como «Volver» (no saca de la app)', async () => {
    const r = await openApp(AppRoutes.plan('p1'));
    expect(router.canGoBack()).toBe(false);

    let handled = false;
    await act(async () => {
      handled = pressAndroidBack();
    });
    await settle();

    // Sin nadie que lo atienda, Android cerraría la app: la ficha es la única de su pila.
    expect(handled).toBe(true);
    expect(pausedExits).toHaveLength(0);
    expect(r.getPathname()).toBe('/');
    expect(visibleScreen('CatalogView')).toBeOnTheScreen();
  });

  test('empujada sin origen desde otra pantalla, el back de Android lo atiende el navegador y vuelve a esa pantalla', async () => {
    const r = await openApp();
    await navigate(() => router.push(AppRoutes.planSection('shortTrips') as never));
    expect(r.getPathname()).toBe('/planes/pocas-horas');
    await navigate(() => router.push(AppRoutes.plan('p1') as never));
    expect(r.getPathname()).toBe('/plan/p1');

    await act(async () => {
      pressAndroidBack();
    });
    await settle();

    expect(pausedExits).toHaveLength(0);
    expect(r.getPathname()).toBe('/planes/pocas-horas');
  });
});
