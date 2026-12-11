import { act, fireEvent, screen, within } from '@testing-library/react-native';
import type { ComponentRef } from 'react';
import { BackHandler, StyleSheet, type View } from 'react-native';
import * as Reanimated from 'react-native-reanimated';

import { Agency, ExperienceCategory, ItineraryStep, localDate, Plan, PlanDate, PlanStatus, utcDate, VerificationStatus } from '@/core';
import { forgetPlanPreview, rememberPlanPreview } from '@/features/plan/model/plan-preview';
import {
  containerTransformFrame,
  forgetOrigin,
  rememberOrigin,
  type PlanPhotoRef,
  type PlanTransitionSupport,
  type Rect,
} from '@/features/plan/navigation/plan-transition';
import { PlanDetailView } from '@/features/plan/views/PlanDetailView';
import { hideSnackbar } from '@/features/shared/components/snackbar';
import { PlanOpen } from '@/ui/theme';

import { FakeCatalogRepository, FakeReviews } from '../../../support/fake-catalog-repository';
import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { createGate } from '../../../support/gate';
import { advanceTime, getAnimatedStyle } from '../../../support/reanimated';
import { enableReduceMotion } from '../../../support/reduce-motion';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));
// `StatusBar` de expo-status-bar no pinta nada: el doble deja ver qué estilo pide.
jest.mock('expo-status-bar', () => {
  const { createElement } = require('react');
  const { View: RNView } = require('react-native');
  return { StatusBar: ({ style }: { style?: string }) => createElement(RNView, { testID: 'status-bar', barStyle: style }) };
});

/** El corte por plataforma: Android salvo que una prueba diga otra cosa. */
let mockSupport: PlanTransitionSupport = { transform: true, animatedReturn: true };
jest.mock('@/features/plan/navigation/plan-transition', () => ({
  ...jest.requireActual('@/features/plan/navigation/plan-transition'),
  planTransitionSupport: () => mockSupport,
}));
/**
 * `withDelay` de verdad, envuelto para ver CON QUÉ demora se agenda la entrada (las exportaciones ESM de
 * Reanimated no se pueden espiar con `jest.spyOn`). No cambia ninguna animación.
 */
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated');
  return { __esModule: true, ...actual, withDelay: jest.fn((...args: unknown[]) => actual.withDelay(...args)) };
});

/**
 * Container transform de la tarjeta a la ficha (D-a, `FinalExplorar`): la foto de la tarjeta crece
 * hasta la foto de la ficha en 300 ms con la curva enfática (480 hasta L28), la lista de abajo se apaga
 * con un velo, la hoja, la barra y los botones entran después; atrás corre la vuelta y recién entonces
 * navega.
 * Ventana de 400 × 800 y la tarjeta de carril del mockup (220 × 260 en (16, 300)).
 */

const WINDOW = { width: 400, height: 800 };
const CARD: Rect = { x: 16, y: 300, width: 220, height: 260 };
const HERO = { top: 0, height: 340 };
const PHOTOS = ['https://f.test/1.jpg', 'https://f.test/2.jpg'];

const plan = (spots = 20, reviewsCount = 0, photos: string[] = PHOTOS) =>
  new Plan({
    id: 'plan-1',
    agencyId: 'ag-1',
    title: 'Santa Fe termal',
    destination: 'Santa Fe de Antioquia',
    category: ExperienceCategory.culture,
    priceCop: 178000,
    status: PlanStatus.published,
    photos,
    reviewsCount,
    averageRating: reviewsCount > 0 ? 4.5 : 0,
    dates: [new PlanDate({ id: 'd-1', planId: 'plan-1', date: localDate(2026, 11, 29), totalSpots: 30, availableSpots: spots })],
  });

/** La foto de la tarjeta debajo de la ficha: se vuelve a medir al volver (en [rect], o desmontada). */
function cardPhoto(rect: Rect | null = CARD): PlanPhotoRef & { place: (r: Rect | null) => void } {
  let current = rect;
  const node = {
    measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => {
      if (current) cb(current.x, current.y, current.width, current.height);
    },
  } as unknown as ComponentRef<typeof View>;
  const ref = {
    current: rect === null ? null : node,
    place(r: Rect | null) {
      current = r;
      ref.current = r === null ? null : node;
    },
  };
  return ref;
}

/** Lo que deja `openPlan` al tocar la tarjeta: el plan que ya tenía (L28) y el origen de su foto. */
function openedFromCard(photo = cardPhoto(), fromCard = plan()) {
  rememberPlanPreview(fromCard);
  rememberOrigin({ planId: 'plan-1', rect: CARD, photo });
  return photo;
}

/** La foto de arriba de la ficha (la primera de la galería). */
const heroImage = () =>
  within(screen.getByTestId('plan-hero', { includeHiddenElements: true })).getAllByTestId('plan-photo-image', { includeHiddenElements: true })[0]!;

/** expo-image avisa que dibujó la foto de arriba (`onDisplay`): recién ahí la ficha tapa la tarjeta. */
async function heroDrawn() {
  await fireEvent(heroImage(), 'display');
}

/** La foto ya crece y pasó un cuadro: el resto de la ficha (barra, hoja entera) ya se montó. */
async function heroDrawnAndFrame() {
  await heroDrawn();
  await advanceTime(16);
}

async function renderPlan(catalog = new FakeCatalogRepository({ details: { 'plan-1': plan() } })) {
  await setWindowSize(WINDOW.width, WINDOW.height);
  return renderScreen(<PlanDetailView planId="plan-1" />, { dependencies: testDependencies({ catalog, reviews: new FakeReviews() as never }) });
}

type Numbers = Record<string, number | undefined>;
const animated = (testID: string): Numbers => {
  const s = getAnimatedStyle(screen.getByTestId(testID, { includeHiddenElements: true })) as Numbers & { transform?: Numbers[] };
  return { ...s, ...Object.assign({}, ...(s.transform ?? [])) };
};
const clip = () => {
  const { left, top, width, height, borderRadius } = animated('plan-transition-clip');
  return { left, top, width, height, borderRadius };
};
/** Si la ficha (el recorte entero) se ve: 0 mientras espera a su foto, así se sigue viendo la tarjeta. */
const clipOpacity = () => animated('plan-transition-clip').opacity;
const content = () => {
  const { opacity, translateX, translateY, scale } = animated('plan-transition-content');
  return { opacity, translateX, translateY, scale };
};
const opacityOf = (testID: string) => animated(testID).opacity;

function expectFrame(progress: number, origin: Rect = CARD, hero = HERO) {
  const f = containerTransformFrame(origin, WINDOW, hero, progress);
  const c = clip();
  expect(c.left).toBeCloseTo(f.x, 3);
  expect(c.top).toBeCloseTo(f.y, 3);
  expect(c.width).toBeCloseTo(f.width, 3);
  expect(c.height).toBeCloseTo(f.height, 3);
  expect(c.borderRadius).toBeCloseTo(f.borderRadius, 3);
  const t = content();
  expect(t.scale).toBeCloseTo(f.scale, 3);
  expect(t.translateX).toBeCloseTo(f.translateX, 3);
  expect(t.translateY).toBeCloseTo(f.translateY, 3);
}

async function scrollTo(y: number) {
  await fireEvent.scroll(screen.getByTestId('plan-detail-scroll'), {
    nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 400, height: 3000 }, layoutMeasurement: { width: 400, height: 800 } },
  });
  await advanceTime(16);
}

/** «Volver» con historial: la navegación de verdad es `fakeRouter.back`. */
async function pressBack() {
  fakeRouter.canGoBack.mockImplementation(() => true);
  await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
}

type BackListener = Parameters<typeof BackHandler.addEventListener>[1];
/** Los que escuchan el back de Android (`BackHandler`), en el orden en que se suscribieron. */
const backListeners: BackListener[] = [];

/**
 * El back de Android: del último que escucha al primero, hasta que uno lo atienda (true). Sin ninguno,
 * lo atiende el navegador o, sin historial, Android sale de la app.
 */
async function pressAndroidBack({ canGoBack = true }: { canGoBack?: boolean } = {}): Promise<boolean> {
  fakeRouter.canGoBack.mockImplementation(() => canGoBack);
  let handled = false;
  await act(async () => {
    for (const listener of [...backListeners].reverse()) {
      if (listener({} as Parameters<BackListener>[0])) {
        handled = true;
        break;
      }
    }
  });
  return handled;
}

beforeEach(() => {
  mockSupport = { transform: true, animatedReturn: true };
  jest.useFakeTimers({ now: utcDate(2026, 11, 26, 17) });
  resetFakeRouter();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  backListeners.length = 0;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    backListeners.push(listener);
    return { remove: () => void backListeners.splice(backListeners.indexOf(listener), 1) };
  });
});
afterEach(async () => {
  forgetOrigin();
  forgetPlanPreview();
  await act(async () => hideSnackbar());
  await restoreWindowSize();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('al abrir desde una tarjeta', () => {
  test('la foto de la tarjeta crece hasta la ficha: del rectángulo de la tarjeta (radio 20) a la ventana en 300 ms', async () => {
    openedFromCard();
    await renderPlan();
    await heroDrawn();

    expectFrame(0);
    // La ficha entera vive dentro del recorte, del tamaño de la ventana, con origen arriba a la izquierda.
    expect(StyleSheet.flatten(screen.getByTestId('plan-transition-clip').props.style)).toMatchObject({ position: 'absolute', overflow: 'hidden' });
    expect(StyleSheet.flatten(screen.getByTestId('plan-transition-content').props.style)).toMatchObject({
      width: 400,
      height: 800,
      transformOrigin: 'left top',
    });

    await advanceTime(100);
    const mid = content().scale!;
    expect(mid).toBeGreaterThan(260 / 340);
    expect(mid).toBeLessThan(1);

    // A los 300 ms (y no a los 480 de antes) ya es la ficha.
    await advanceTime(210);
    expectFrame(1);
  });

  test('un velo del fondo apaga la lista de abajo (0 → .65)', async () => {
    openedFromCard();
    await renderPlan();
    await heroDrawn();

    const veil = screen.getByTestId('plan-transition-veil', { includeHiddenElements: true });
    expect(veil.props.pointerEvents).toBe('none');
    expect(opacityOf('plan-transition-veil')).toBe(0);
    await advanceTime(270);
    expect(opacityOf('plan-transition-veil')).toBeCloseTo(0.65, 5);
  });

  test('la hoja, la barra y los botones entran después (120, 170 y 190 ms) y a los 450 ms todo está quieto', async () => {
    openedFromCard();
    await renderPlan();
    await heroDrawn();

    expect(opacityOf('plan-detail-sheet')).toBe(0);
    expect(animated('plan-detail-sheet').translateY).toBe(24);
    expect(opacityOf('plan-detail-bar')).toBe(0);
    expect(opacityOf('plan-detail-glass')).toBe(0);

    await advanceTime(110);
    expect([opacityOf('plan-detail-sheet'), opacityOf('plan-detail-bar'), opacityOf('plan-detail-glass')]).toEqual([0, 0, 0]);
    await advanceTime(50);
    expect(opacityOf('plan-detail-sheet')).toBeGreaterThan(0);
    expect(opacityOf('plan-detail-bar')).toBe(0);
    await advanceTime(20);
    expect(opacityOf('plan-detail-bar')).toBeGreaterThan(0);
    expect(opacityOf('plan-detail-glass')).toBe(0);
    await advanceTime(270);
    expect(animated('plan-detail-sheet')).toMatchObject({ opacity: 1, translateY: 0 });
    expect(animated('plan-detail-bar')).toMatchObject({ opacity: 1, translateY: 0 });
    expect(opacityOf('plan-detail-glass')).toBe(1);
    expectFrame(1);
  });

  test('sin tarjeta, mientras carga la barra de estado es la del tema (el marcador no es una foto)', async () => {
    const catalog = new FakeCatalogRepository({ details: { 'plan-1': plan() } });
    catalog.gate = createGate();
    await renderPlan(catalog);

    expect(screen.getByTestId('plan-detail-skeleton', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('status-bar', { includeHiddenElements: true })).toBeNull();
  });

  test('el origen solo vale para la ficha del mismo plan: otro entra con la entrada por defecto', async () => {
    rememberOrigin({ planId: 'plan-2', rect: CARD, photo: cardPhoto() });
    await renderPlan();

    expect(content()).toMatchObject({ opacity: 0, scale: 1, translateY: 24 });
    expect(clip()).toEqual({ left: 0, top: 0, width: 400, height: 800, borderRadius: 0 });
  });
});

describe('parpadeo al tocar la tarjeta: la ficha no la tapa hasta que su foto se dibujó (L28)', () => {
  test('la ficha no se ve (recorte con opacidad 0), no crece y no apaga la lista hasta que la foto avisa `onDisplay`', async () => {
    openedFromCard();
    await renderPlan();

    // Recién montada, la foto de la ficha todavía no se dibujó: si se viera, sería un hueco del color
    // del fondo justo encima de la foto de la tarjeta (el cuadro vacío de la grabación).
    expect(clipOpacity()).toBe(0);
    expect(opacityOf('plan-transition-veil')).toBe(0);
    await advanceTime(80);
    expect(clipOpacity()).toBe(0);
    expectFrame(0);
    expect(opacityOf('plan-transition-veil')).toBe(0);

    await heroDrawn();
    expect(clipOpacity()).toBe(1);
    await advanceTime(100);
    expect(content().scale).toBeGreaterThan(260 / 340);
    expect(content().scale).toBeLessThan(1);
    expect(opacityOf('plan-transition-veil')).toBeGreaterThan(0);
  });

  test('si la foto no avisa en 120 ms (tarda o falló), crece igual: la apertura nunca se queda esperando', async () => {
    openedFromCard();
    await renderPlan();

    await advanceTime(110);
    expect(clipOpacity()).toBe(0);
    await advanceTime(20);
    expect(clipOpacity()).toBe(1);
    await advanceTime(310);
    expectFrame(1);
    // Un `onDisplay` tardío no vuelve a arrancar nada.
    await heroDrawn();
    await advanceTime(50);
    expectFrame(1);
  });

  test('un plan sin fotos no espera: el emoji sobre menta se dibuja en el primer cuadro', async () => {
    const noPhotos = plan(20, 0, []);
    openedFromCard(cardPhoto(), noPhotos);
    await renderPlan(new FakeCatalogRepository({ details: { 'plan-1': noPhotos } }));

    expect(clipOpacity()).toBe(1);
    await advanceTime(100);
    expect(content().scale).toBeLessThan(1);
    expect(content().scale).toBeGreaterThan(260 / 340);
  });

  test('sin tarjeta no espera a la foto (entra con la entrada por defecto)', async () => {
    await renderPlan();
    expect(clipOpacity()).toBe(1);
  });

  test('con reduce motion tampoco espera: el fundido de 150 ms tapa la foto mientras se decodifica', async () => {
    enableReduceMotion();
    openedFromCard();
    await renderPlan();
    await advanceTime(16);

    expect(clipOpacity()).toBe(1);
    expect(content().scale).toBe(1);
  });

  test('atrás mientras espera la foto: vuelve sin haber crecido y navega una sola vez', async () => {
    openedFromCard();
    await renderPlan();

    await pressBack();
    await advanceTime(400);
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
    expect(clipOpacity()).toBe(0);
    expectFrame(0);
  });
});

describe('apertura por etapas: la foto, el primer viewport y lo de abajo (A/B del orquestador, L28)', () => {
  /** Un plan con hoja larga: agencia, experiencia, incluye, itinerario, punto de encuentro, política, reseñas y dos fotos. */
  const longPlan = () =>
    new Plan({
      id: 'plan-1',
      agencyId: 'ag-1',
      title: 'Santa Fe termal',
      destination: 'Santa Fe de Antioquia',
      category: ExperienceCategory.culture,
      priceCop: 178000,
      status: PlanStatus.published,
      photos: PHOTOS,
      description: 'Aguas termales y pueblo patrimonio.',
      includes: ['Guía bilingüe'],
      meetingPoint: 'Parque de Santa Fe',
      cancellationPolicy: 'Cancelación gratuita hasta 48 horas antes.',
      itinerary: [new ItineraryStep({ time: '06:00', activity: 'Salida' }), new ItineraryStep({ time: '09:00', activity: 'Termales' })],
      reviewsCount: 3,
      averageRating: 4.5,
      agency: new Agency({ id: 'ag-1', name: 'Rutas de Antioquia', rntNumber: '12345', commercialRegistration: '1', verificationStatus: VerificationStatus.verified }),
      dates: [new PlanDate({ id: 'd-1', planId: 'plan-1', date: localDate(2026, 11, 29), totalSpots: 30, availableSpots: 20 })],
    });
  const heroImages = () =>
    within(screen.getByTestId('plan-hero', { includeHiddenElements: true })).getAllByTestId('plan-photo-image', { includeHiddenElements: true });
  const title = () => screen.getByRole('header', { name: 'Santa Fe termal' });
  /** Lo de abajo del primer viewport: itinerario, punto de encuentro, política y reseñas. */
  const belowFold = () => [
    screen.queryByTestId('itinerary-card'),
    screen.queryByText('Punto de encuentro'),
    screen.queryByTestId('cancellation-card'),
    screen.queryByText('Reseñas verificadas (3)'),
  ];
  /** Retiene el cuadro siguiente (`afterNextFrame`): lo que se monte ahí espera a `release()`. */
  function holdFrames() {
    const frames: (() => void)[] = [];
    jest.spyOn(require('@/features/plan/navigation/after-next-frame'), 'afterNextFrame').mockImplementation(((callback: () => void) => {
      frames.push(callback);
      return () => {};
    }) as never);
    return {
      frames,
      release: () => act(async () => frames.splice(0).forEach((run) => run())),
    };
  }

  async function openLong() {
    openedFromCard(cardPhoto(), longPlan());
    await renderPlan(new FakeCatalogRepository({ details: { 'plan-1': longPlan() } }));
  }

  test('el primer render trae SOLO la foto de arriba: ni la cabecera de la hoja, ni la barra, ni las otras fotos', async () => {
    await openLong();

    expect(heroImages()).toHaveLength(1);
    expect(screen.queryByRole('header', { name: 'Santa Fe termal' })).toBeNull();
    expect(screen.queryByTestId('booking-bar')).toBeNull();
    expect(screen.queryByTestId('plan-agency-card')).toBeNull();
    expect(screen.queryByTestId('gallery-dots', { includeHiddenElements: true })).toBeNull();
    // La barra de estado tampoco cambia mientras la ficha espera invisible su foto (la lista sigue a la vista).
    expect(screen.queryByTestId('status-bar', { includeHiddenElements: true })).toBeNull();
  });

  test('al dibujarse la foto crece YA; en el cuadro siguiente llega SOLO el primer viewport, sin remontar la foto', async () => {
    const { frames, release } = holdFrames();
    await openLong();
    const hero = heroImage();

    await heroDrawn();
    await advanceTime(32);
    // Destapada y creciendo con la hoja todavía vacía: la apertura no espera a ningún render grande.
    expect(clipOpacity()).toBe(1);
    expect(content().scale).toBeGreaterThan(260 / 340);
    expect(screen.queryByTestId('booking-bar')).toBeNull();
    expect(frames).toHaveLength(1);

    await release();
    // El primer viewport: cabecera, agencia, «La experiencia», «Incluye», la barra, comparar y los puntos.
    expect(title()).toBeOnTheScreen();
    expect(screen.getByTestId('plan-agency-card')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'La experiencia' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Incluye' })).toBeOnTheScreen();
    expect(screen.getByTestId('booking-bar')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Agregar a comparar: Santa Fe termal' })).toBeOnTheScreen();
    expect(screen.getByTestId('gallery-dots', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByTestId('status-bar', { includeHiddenElements: true }).props.barStyle).toBe('light');
    // Lo de abajo y las otras fotos, todavía no; la foto es la misma.
    expect(belowFold()).toEqual([null, null, null, null]);
    expect(heroImages()).toHaveLength(1);
    expect(heroImage()).toBe(hero);
  });

  test('hoja, barra y vidrio entran a sus demoras (120 / 170 / 190 ms) con el primer viewport, sin esperar a lo de abajo', async () => {
    await openLong();
    await heroDrawnAndFrame();

    await advanceTime(134);
    expect(opacityOf('plan-detail-sheet')).toBeGreaterThan(0);
    expect(opacityOf('plan-detail-bar')).toBe(0);
    await advanceTime(50);
    expect(opacityOf('plan-detail-bar')).toBeGreaterThan(0);
    // A los 200 ms la hoja y la barra ya entran, y lo de abajo todavía no se montó.
    expect(belowFold()).toEqual([null, null, null, null]);
  });

  test('con la apertura quieta (~430 ms) se monta lo de abajo y las otras fotos, sin remontar la foto ni la cabecera', async () => {
    await openLong();
    await heroDrawnAndFrame();
    const hero = heroImage();
    const header = title();

    await advanceTime(400);
    expect(belowFold()).toEqual([null, null, null, null]);
    await advanceTime(60);
    expect(belowFold().every((el) => el !== null)).toBe(true);
    expect(heroImages()).toHaveLength(2);
    expect(heroImage()).toBe(hero);
    expect(title()).toBe(header);
  });

  test('si el primer viewport se demora, hoja, barra y vidrio esperan (nunca aparecen vacíos) aunque la foto termine de crecer', async () => {
    const { release } = holdFrames();
    await openLong();
    await heroDrawn();

    await advanceTime(400);
    expectFrame(1);
    expect([opacityOf('plan-detail-sheet'), opacityOf('plan-detail-bar'), opacityOf('plan-detail-glass')]).toEqual([0, 0, 0]);

    await release();
    await advanceTime(400);
    expect(screen.getByTestId('booking-bar')).toBeOnTheScreen();
    expect([opacityOf('plan-detail-sheet'), opacityOf('plan-detail-bar'), opacityOf('plan-detail-glass')]).toEqual([1, 1, 1]);
  });

  test('scrollear antes de que la apertura termine monta lo de abajo en el acto', async () => {
    await openLong();
    await heroDrawnAndFrame();
    expect(belowFold()).toEqual([null, null, null, null]);

    await fireEvent(screen.getByTestId('plan-detail-scroll'), 'scrollBeginDrag');

    expect(belowFold().every((el) => el !== null)).toBe(true);
  });

  test('«Cambiar» antes de que la apertura termine abre «Elige la fecha» igual', async () => {
    await openLong();
    await heroDrawnAndFrame();
    expect(screen.queryByTestId('date-sheet')).toBeNull();

    await fireEvent.press(screen.getByTestId('chosen-date'));

    expect(screen.getByTestId('date-sheet')).toBeOnTheScreen();
  });

  test('el tope de la espera queda agendado en la animación al montar (hilo de UI): no depende de un temporizador de JS', async () => {
    const withDelay = Reanimated.withDelay as unknown as jest.Mock;
    withDelay.mockClear();
    openedFromCard();
    await renderPlan();

    // Antes de que pase ningún tiempo: la foto, el velo y el recorte ya llevan su arranque a los 120 ms.
    const delays = withDelay.mock.calls.map(([delay]) => delay);
    expect(delays.filter((delay) => delay === PlanOpen.photoWait).length).toBeGreaterThanOrEqual(3);
  });

  test('sin tarjeta, el primer render ya es la ficha entera (no hay foto que crezca)', async () => {
    await renderPlan(new FakeCatalogRepository({ details: { 'plan-1': longPlan() } }));
    expect(screen.getByTestId('booking-bar')).toBeOnTheScreen();
    expect(belowFold().every((el) => el !== null)).toBe(true);
  });
});

describe('el plan de la tarjeta se pinta de una (L28)', () => {
  /** El detalle fresco todavía en camino. */
  function slowCatalog(fresh = plan()) {
    const catalog = new FakeCatalogRepository({ details: { 'plan-1': fresh } });
    catalog.gate = createGate();
    return catalog;
  }

  test('sin esqueleto: la hoja y la barra con los datos de la tarjeta en cuanto la foto crece, aunque el detalle no llegó', async () => {
    openedFromCard();
    const catalog = slowCatalog();
    await renderPlan(catalog);

    expect(screen.queryByTestId('plan-detail-skeleton', { includeHiddenElements: true })).toBeNull();
    await heroDrawnAndFrame();
    expect(screen.getByRole('header', { name: 'Santa Fe termal' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('booking-bar')).getByText('20 cupos')).toBeOnTheScreen();
    expect(screen.queryByTestId('plan-detail-skeleton', { includeHiddenElements: true })).toBeNull();
    expect(catalog.requestedPlanIds).toEqual(['plan-1']);
  });

  test('parpadeo al cargar el detalle: la foto de arriba es el MISMO elemento antes y después (no se vuelve a montar)', async () => {
    openedFromCard();
    const catalog = slowCatalog(plan(3));
    await renderPlan(catalog);
    const before = heroImage();
    expect(JSON.stringify(before.props.source)).toContain(PHOTOS[0]);
    await heroDrawnAndFrame();
    expect(heroImage()).toBe(before);

    await act(async () => catalog.gate!.resolve());

    // Llegó el detalle fresco (otro objeto, con otros cupos)…
    expect(within(screen.getByTestId('booking-bar')).getByText('Últimos 3 cupos')).toBeOnTheScreen();
    // …y la foto sigue siendo la misma vista: expo-image no la vuelve a decodificar (ni pinta un cuadro vacío).
    expect(heroImage()).toBe(before);
    expect(JSON.stringify(heroImage().props.source)).toContain(PHOTOS[0]);
  });

  test('mientras llegan las reseñas, su sección espera con un marcador (no dice «Carga al volver a abrir…»)', async () => {
    openedFromCard(cardPhoto(), plan(20, 3));
    const reviews = new FakeReviews();
    reviews.gate = createGate();
    await setWindowSize(WINDOW.width, WINDOW.height);
    await renderScreen(<PlanDetailView planId="plan-1" />, {
      dependencies: testDependencies({ catalog: new FakeCatalogRepository({ details: { 'plan-1': plan(20, 3) } }), reviews: reviews as never }),
    });
    // Las reseñas van al final de la hoja: se montan con la apertura quieta.
    await heroDrawnAndFrame();
    await advanceTime(500);

    expect(screen.getByRole('header', { name: 'Reseñas verificadas (3)' })).toBeOnTheScreen();
    expect(screen.getAllByTestId('plan-reviews-skeleton', { includeHiddenElements: true }).length).toBeGreaterThan(0);
    expect(screen.queryByText('Carga al volver a abrir…')).toBeNull();
  });

  test('si el detalle no llega, se queda el plan de la tarjeta y avisa «No pudimos actualizar el plan.»', async () => {
    openedFromCard();
    const catalog = new FakeCatalogRepository({ details: { 'plan-1': plan() } });
    catalog.failure = new Error('sin red');
    await renderPlan(catalog);
    await heroDrawnAndFrame();

    expect(screen.queryByText('No pudimos cargar el plan')).toBeNull();
    expect(screen.getByRole('header', { name: 'Santa Fe termal' })).toBeOnTheScreen();
    expect(screen.getByText('No pudimos actualizar el plan.')).toBeOnTheScreen();
  });
});

describe('sin origen (comparador, reservas, enlace directo)', () => {
  test('usa la entrada por defecto: fundido + subida de 24 px, sin escala ni recorte', async () => {
    await renderPlan();

    expect(clip()).toEqual({ left: 0, top: 0, width: 400, height: 800, borderRadius: 0 });
    expect(content()).toMatchObject({ opacity: 0, translateY: 24, scale: 1 });
    // La hoja y los botones ya están: entra la ficha entera.
    expect(opacityOf('plan-detail-sheet')).toBe(1);
    expect(opacityOf('plan-detail-glass')).toBe(1);

    await advanceTime(500);
    expect(content()).toMatchObject({ opacity: 1, translateY: 0, scale: 1 });
  });

  test('atrás navega en el acto: es una card y se va con el fundido nativo', async () => {
    await renderPlan();
    await advanceTime(600);

    await pressBack();
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
    expect(content()).toMatchObject({ opacity: 1, translateY: 0, scale: 1 });
  });

  test('con historial, el back de Android es del navegador (la ficha no lo atiende)', async () => {
    await renderPlan();
    await advanceTime(600);

    expect(await pressAndroidBack({ canGoBack: true })).toBe(false);
    expect(fakeRouter.back).not.toHaveBeenCalled();
    expect(fakeRouter.replace).not.toHaveBeenCalled();
  });

  test('sin historial (enlace directo en frío), el back de Android hace lo de «Volver»: lleva a Explorar sin salir de la app', async () => {
    await renderPlan();
    await advanceTime(600);

    expect(await pressAndroidBack({ canGoBack: false })).toBe(true);
    expect(fakeRouter.replace).toHaveBeenCalledWith('/');
    expect(fakeRouter.back).not.toHaveBeenCalled();
  });
});

describe('con reduce motion', () => {
  test('fundido de 150 ms, sin escala ni recorte aunque venga de una tarjeta', async () => {
    enableReduceMotion();
    openedFromCard();
    await renderPlan();
    // Reduce motion llega con la respuesta de `AccessibilityInfo`, ya montada la ficha: un cuadro.
    await advanceTime(16);

    expect(content()).toMatchObject({ scale: 1, translateY: 0 });
    expect(content().opacity).toBeLessThan(0.3);
    expect(clip()).toEqual({ left: 0, top: 0, width: 400, height: 800, borderRadius: 0 });
    await advanceTime(60);
    expect(content().scale).toBe(1);
    await advanceTime(120);
    expect(content()).toMatchObject({ opacity: 1, scale: 1 });

    await pressBack();
    await advanceTime(60);
    expect(content().scale).toBe(1);
    expect(fakeRouter.back).not.toHaveBeenCalled();
    await advanceTime(150);
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe('la vuelta (atrás, botón y back de Android)', () => {
  async function openAndSettle(photo = cardPhoto()) {
    openedFromCard(photo);
    await renderPlan();
    await advanceTime(1000);
    return photo;
  }

  test('«Volver» espera la animación inversa (300 ms) y después navega; la foto termina en la tarjeta', async () => {
    await openAndSettle();

    await pressBack();
    expect(fakeRouter.back).not.toHaveBeenCalled();
    await advanceTime(200);
    expect(fakeRouter.back).not.toHaveBeenCalled();
    expect(content().scale).toBeLessThan(1);

    await advanceTime(120);
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
    expectFrame(0);
  });

  test('la hoja, la barra y los botones se van antes que la foto', async () => {
    await openAndSettle();

    await pressBack();
    await advanceTime(160);
    expect(opacityOf('plan-detail-sheet')).toBe(0);
    expect(opacityOf('plan-detail-bar')).toBe(0);
    expect(opacityOf('plan-detail-glass')).toBe(0);
    expect(content().scale).toBeLessThan(1);
  });

  test('el back de Android lo atiende la ficha (no el navegador) y hace la misma vuelta, en 300 ms', async () => {
    await openAndSettle();

    expect(await pressAndroidBack()).toBe(true);
    expect(fakeRouter.back).not.toHaveBeenCalled();
    await advanceTime(200);
    expect(fakeRouter.back).not.toHaveBeenCalled();
    expect(content().scale).toBeLessThan(1);
    await advanceTime(120);
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
    expectFrame(0);
  });

  test('un segundo atrás mientras vuelve no navega dos veces (y el back de Android no se escapa al navegador)', async () => {
    await openAndSettle();

    await pressBack();
    expect(await pressAndroidBack()).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    await advanceTime(600);
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
  });

  test('solo escucha el back de Android mientras está montada y enfocada', async () => {
    openedFromCard();
    const { unmount } = await renderPlan();
    expect(backListeners).toHaveLength(1);

    await act(async () => unmount());
    expect(backListeners).toHaveLength(0);
  });

  test('vuelve a medir la tarjeta: si la lista se movió debajo, la foto vuelve a su lugar de ahora', async () => {
    const photo = await openAndSettle();
    const moved = { ...CARD, y: 120 };
    photo.place(moved);

    await pressBack();
    await advanceTime(600);
    expectFrame(0, moved);
  });

  test('con la ficha scrolleada y la foto todavía visible, parte del rectángulo real de la foto (top negativo)', async () => {
    await openAndSettle();
    await scrollTo(150);

    await pressBack();
    // Una copia de la foto fuera del scroll (que recorta lo que quedó arriba), en su lugar real.
    const standIn = screen.getByTestId('plan-hero-stand-in', { includeHiddenElements: true });
    expect(StyleSheet.flatten(standIn.props.style)).toMatchObject({ position: 'absolute', top: -150, height: 340, left: 0, right: 0 });
    expect(within(screen.getByTestId('plan-detail-scroll')).queryByTestId('plan-hero-stand-in', { includeHiddenElements: true })).toBeNull();
    expect(JSON.stringify(within(standIn).getByTestId('plan-photo-image', { includeHiddenElements: true }).props.source)).toContain(PHOTOS[0]);

    await advanceTime(600);
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
    expectFrame(0, CARD, { top: -150, height: 340 });
  });

  test('la copia es la foto de la galería que se estaba viendo', async () => {
    await openAndSettle();
    await fireEvent.scroll(screen.getByTestId('plan-gallery'), {
      nativeEvent: { contentOffset: { x: 400, y: 0 }, contentSize: { width: 800, height: 340 }, layoutMeasurement: { width: 400, height: 340 } },
    });
    await scrollTo(100);

    await pressBack();
    const standIn = screen.getByTestId('plan-hero-stand-in', { includeHiddenElements: true });
    expect(JSON.stringify(within(standIn).getByTestId('plan-photo-image', { includeHiddenElements: true }).props.source)).toContain(PHOTOS[1]);
  });

  test('con la ficha scrolleada hasta tapar la foto, vuelve con fundido (sin escala)', async () => {
    await openAndSettle();
    // La hoja (en 312 − scroll) ya pasó la barra de arriba (82 con la zona segura de 24).
    await scrollTo(300);

    await pressBack();
    await advanceTime(100);
    expect(content().scale).toBe(1);
    expect(clip()).toEqual({ left: 0, top: 0, width: 400, height: 800, borderRadius: 0 });
    await advanceTime(200);
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
    expect(content()).toMatchObject({ opacity: 0, scale: 1 });
    expect(screen.queryByTestId('plan-hero-stand-in', { includeHiddenElements: true })).toBeNull();
  });

  test('si la tarjeta ya no está montada, vuelve con fundido', async () => {
    const photo = await openAndSettle();
    photo.place(null);

    await pressBack();
    await advanceTime(100);
    expect(content().scale).toBe(1);
    await advanceTime(200);
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
  });

  test('si la tarjeta quedó fuera de la ventana, vuelve con fundido', async () => {
    const photo = await openAndSettle();
    photo.place({ ...CARD, y: 900 });

    await pressBack();
    await advanceTime(100);
    expect(content().scale).toBe(1);
    await advanceTime(200);
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe('corte por plataforma', () => {
  test('iOS (plan B): aunque haya origen entra con la entrada por defecto y atrás no espera', async () => {
    mockSupport = jest.requireActual('@/features/plan/navigation/plan-transition').planTransitionSupport('ios');
    openedFromCard();
    await renderPlan();

    expect(content()).toMatchObject({ opacity: 0, translateY: 24, scale: 1 });
    await advanceTime(600);
    await pressBack();
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
    // Con historial, un back del sistema no lo frena la ficha: atrás es el del navegador.
    expect(await pressAndroidBack({ canGoBack: true })).toBe(false);
  });

  test('web: crece desde la tarjeta, pero atrás no espera', async () => {
    mockSupport = jest.requireActual('@/features/plan/navigation/plan-transition').planTransitionSupport('web');
    openedFromCard();
    await renderPlan();

    expectFrame(0);
    await advanceTime(600);
    await pressBack();
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
    expect(await pressAndroidBack({ canGoBack: true })).toBe(false);
  });
});
