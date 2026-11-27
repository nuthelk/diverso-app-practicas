import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { BackHandler } from 'react-native';
import * as Reanimated from 'react-native-reanimated';

import { ExperienceCategory, localDate, Plan, PlanDate, PlanStatus } from '@/core';
import { goTo } from '@/features/checkout/go-to';
import type { PlanTransitionSupport } from '@/features/plan/plan-transition';
import { AppRoutes } from '@/router';

import { settle, startApp, visibleScreen } from '../support/app';
import { FakeCatalogRepository, FakeReviews } from '../support/fake-catalog-repository';
import { testDependencies } from '../support/test-dependencies';

/** Android: la ficha hace su vuelta animada (en Jest el sistema operativo es iOS). */
let mockSupport: PlanTransitionSupport = { transform: true, animatedReturn: true };
jest.mock('@/features/plan/plan-transition', () => ({
  ...jest.requireActual('@/features/plan/plan-transition'),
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
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('lo que saca a la ficha de la pila sin ser «atrás» pasa en el acto', () => {
  test('pestañas → ficha → checkout → goTo(/reserva/abc): termina en /reserva/abc (no en Explorar)', async () => {
    const r = await openApp();
    await navigate(() => router.push(AppRoutes.plan('p1') as never));
    await navigate(() => router.push(AppRoutes.checkout('p1', 'd1') as never));
    expect(r.getPathname()).toBe('/checkout/p1/d1');

    await navigate(() => goTo(router, AppRoutes.booking('abc')));
    await finishExits();

    expect(r.getPathname()).toBe('/reserva/abc');
    expect(router.canGoBack()).toBe(false);
  });

  test('con checkout encima, el back de Android vuelve a la ficha sin animar (no es la enfocada)', async () => {
    const r = await openApp();
    await navigate(() => router.push(AppRoutes.plan('p1') as never));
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
    await navigate(() => router.push(AppRoutes.plan('p1') as never));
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
    await navigate(() => router.push(AppRoutes.plan('p1') as never));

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

describe('enlace directo en frío a la ficha (la primera de la pila)', () => {
  test('/plan/:id: «atrás» hace la vuelta y lleva a Explorar', async () => {
    const r = await openApp(AppRoutes.plan('p1'));
    expect(r.getPathname()).toBe('/plan/p1');
    expect(router.canGoBack()).toBe(false);

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    await settle();
    expect(r.getPathname()).toBe('/plan/p1');

    await finishExits();
    expect(r.getPathname()).toBe('/');
    expect(visibleScreen('CatalogView')).toBeOnTheScreen();
  });
});
