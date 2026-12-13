import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { Linking, Share, StyleSheet } from 'react-native';

import {
  Agency,
  ExperienceCategory,
  ItineraryStep,
  localDate,
  Plan,
  PlanDate,
  PlanStatus,
  PublicReview,
  ReviewReply,
  utcDate,
  VerificationStatus,
} from '@/core';
import { clearCompared, compareSelection, toggleCompared } from '@/features/catalog/model/compare-selection';
import { PlanDetailView } from '@/features/plan/views/PlanDetailView';
import { hideSnackbar } from '@/features/shared/components/snackbar';
import { darkPalette, lightPalette, linkStyle } from '@/ui/theme';

import { FakeCatalogRepository, testPlan, FakeReviews } from '../../../support/fake-catalog-repository';
import { createGate } from '../../../support/gate';
import { BUCKET_CARD_PHOTO, BUCKET_PHOTO } from '../../../support/plan-photo-urls';
import { testDependencies } from '../../../support/test-dependencies';
import { resetFakeRouter, fakeRouter } from '../../../support/fake-expo-router';
import { advanceTime, getAnimatedStyle } from '../../../support/reanimated';
import { enableReduceMotion } from '../../../support/reduce-motion';
import { setWindowSize, renderScreen, restoreWindowSize } from '../../../support/render-screen';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));
// `StatusBar` de expo-status-bar no pinta nada: el doble deja ver qué estilo pide.
jest.mock('expo-status-bar', () => {
  const { createElement } = require('react');
  const { View: RNView } = require('react-native');
  return { StatusBar: ({ style }: { style?: string }) => createElement(RNView, { testID: 'status-bar', barStyle: style }) };
});

/**
 * Ficha del plan: la barra de reserva con la fecha elegida (`FinalPlan`: caja mes/día, fecha larga,
 * cupos y «Cambiar», que abre «Elige la fecha»; confirmar otra fecha la cambia con un destello menta
 * y «Reservar y pagar» lleva a checkout con ella), sin fechas, error + reintentar, tarjeta de la
 * agencia, reseñas y el orden de la pantalla (la barra va debajo del scroll). Reloj fijo: jueves 26
 * de noviembre de 2026, 12:00 en Bogotá.
 */

const THURSDAY = utcDate(2026, 11, 26, 17);

const departure = (id: string, month: number, day: number, spots: number) =>
  new PlanDate({ id, planId: 'plan-1', date: localDate(2026, month, day), totalSpots: 30, availableSpots: spots });

/** Las salidas del mockup: domingo 29 (22), miércoles 2 (2: últimos), sábado 5 agotada y martes 8 (10). */
const mockupDates = () => [
  departure('nov-29', 11, 29, 22),
  departure('dec-02', 12, 2, 2),
  departure('dec-05', 12, 5, 0),
  departure('dec-08', 12, 8, 10),
];

async function renderPlanDetail(catalog: FakeCatalogRepository, reviews = new FakeReviews(), width = 600) {
  await setWindowSize(width, 1000);
  await renderScreen(<PlanDetailView planId="plan-1" />, {
    dependencies: testDependencies({ catalog, reviews: reviews as never }),
  });
  return catalog;
}

const catalogWithDates = (dates = mockupDates()) => new FakeCatalogRepository({ details: { 'plan-1': testPlan({ dates }) } });

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const bar = () => within(screen.getByTestId('booking-bar'));
/** Texto de un elemento anfitrión (sus hijos de texto, en orden). */
type HostNode = { children: (string | HostNode)[] };
const textOf = (el: unknown): string => (el as HostNode).children.map((c) => (typeof c === 'string' ? c : textOf(c))).join('');
const chosenDate = () => screen.getByTestId('chosen-date');
const backgroundOf = (el: Parameters<typeof getAnimatedStyle>[0]) =>
  (getAnimatedStyle(el) as { backgroundColor?: string }).backgroundColor;
/** Lo que tarda en entrar o salir la hoja (460 ms, con aire). */
const settle = () => advanceTime(600);

async function openDates() {
  await fireEvent.press(chosenDate());
  await settle();
}

async function confirmDate(id: string) {
  await openDates();
  await fireEvent.press(screen.getByTestId(`date-option-${id}`));
  await fireEvent.press(screen.getByTestId('date-sheet-confirm'));
}

beforeEach(() => {
  jest.useFakeTimers({ now: THURSDAY });
  resetFakeRouter();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(async () => {
  await restoreWindowSize();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('barra de reserva (FinalPlan)', () => {
  test('muestra la fecha más cercana: caja NOV/29, la fecha larga, sus cupos y «Cambiar»', async () => {
    await renderPlanDetail(catalogWithDates());

    expect(bar().getByText('Fecha elegida')).toBeOnTheScreen();
    expect(bar().getByText('NOV')).toBeOnTheScreen();
    expect(bar().getByText('29')).toBeOnTheScreen();
    expect(bar().getByText('Domingo 29 de noviembre')).toBeOnTheScreen();
    expect(styleOf(bar().getByText('22 cupos')).color).toBe(lightPalette.inkSecondary);
    expect(styleOf(bar().getByText('Cambiar'))).toMatchObject(linkStyle(lightPalette));
    expect(chosenDate().props.accessibilityLabel).toBe('Fecha elegida: Domingo 29 de noviembre, 22 cupos');
  });

  test('la fecha larga puede ocupar 2 líneas (a 360 de ancho «Domingo 29 de noviembre» no cabe en una)', async () => {
    await renderPlanDetail(catalogWithDates(), new FakeReviews(), 360);

    expect(bar().getByText('Domingo 29 de noviembre').props.numberOfLines).toBe(2);
  });

  test('precio por persona y precio final', async () => {
    await renderPlanDetail(catalogWithDates());

    expect(bar().getByText(/^\$\s178\.000$/)).toBeOnTheScreen();
    expect(bar().getByText('por persona, precio final')).toBeOnTheScreen();
  });

  test('sin elegir, «Reservar y pagar» lleva a checkout con la fecha más cercana', async () => {
    await renderPlanDetail(catalogWithDates());

    await fireEvent.press(screen.getByRole('button', { name: 'Reservar y pagar' }));

    expect(fakeRouter.push).toHaveBeenCalledWith('/checkout/plan-1/nov-29');
  });

  test('«Cambiar» abre «Elige la fecha» con la elegida marcada y «Mantener esta fecha»', async () => {
    await renderPlanDetail(catalogWithDates());

    await openDates();

    expect(screen.getByRole('header', { name: 'Elige la fecha' })).toBeOnTheScreen();
    expect(screen.getByTestId('date-option-nov-29').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('date-sheet-confirm')).toHaveTextContent('Mantener esta fecha');
    // Agrupadas por mes, con las agotadas a la vista.
    expect(screen.getByTestId('date-group-2026-11').props.accessibilityLabel).toBe('Noviembre 2026');
    expect(within(screen.getByTestId('date-group-2026-12')).getByText('Agotado')).toBeOnTheScreen();
    expect(within(screen.getByTestId('date-group-2026-12')).getByText('Últimos 2 cupos')).toBeOnTheScreen();
  });

  test('elegir una agotada no cambia la marcada ni el botón', async () => {
    await renderPlanDetail(catalogWithDates());
    await openDates();

    await fireEvent.press(screen.getByTestId('date-option-dec-05'));

    expect(screen.getByTestId('date-option-dec-05').props.accessibilityState).toMatchObject({ checked: false, disabled: true });
    expect(screen.getByTestId('date-option-nov-29').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('date-sheet-confirm')).toHaveTextContent('Mantener esta fecha');
  });

  test('confirmar otra fecha actualiza la barra y «Reservar y pagar» lleva a checkout con esa fecha', async () => {
    await renderPlanDetail(catalogWithDates());
    await openDates();
    await fireEvent.press(screen.getByTestId('date-option-dec-02'));
    expect(screen.getByTestId('date-sheet-confirm')).toHaveTextContent('Elegir miércoles 2 de diciembre');

    await fireEvent.press(screen.getByTestId('date-sheet-confirm'));
    await settle();

    expect(screen.queryByRole('header', { name: 'Elige la fecha' })).toBeNull();
    expect(bar().getByText('DIC')).toBeOnTheScreen();
    expect(bar().getByText('Miércoles 2 de diciembre')).toBeOnTheScreen();
    // Pocos cupos: en el ámbar de aviso.
    expect(styleOf(bar().getByText('Últimos 2 cupos')).color).toBe(lightPalette.onWarning);
    await fireEvent.press(screen.getByRole('button', { name: 'Reservar y pagar' }));
    expect(fakeRouter.push).toHaveBeenCalledWith('/checkout/plan-1/dec-02');
  });

  test('cerrar con el velo descarta la marcada', async () => {
    await renderPlanDetail(catalogWithDates());
    await openDates();
    await fireEvent.press(screen.getByTestId('date-option-dec-08'));

    await fireEvent.press(screen.getByTestId('date-sheet-scrim', { includeHiddenElements: true }));
    await settle();

    expect(bar().getByText('Domingo 29 de noviembre')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Reservar y pagar' }));
    expect(fakeRouter.push).toHaveBeenCalledWith('/checkout/plan-1/nov-29');
  });

  test('al confirmar otra fecha la barra destella en `tonal` (600 ms) y vuelve a blanco', async () => {
    await renderPlanDetail(catalogWithDates());
    expect(backgroundOf(chosenDate())).toBe(lightPalette.surface);

    await confirmDate('dec-08');
    await advanceTime(600);
    expect(backgroundOf(chosenDate())).toBe(lightPalette.tonal);

    await advanceTime(100 + 600 + 16);
    expect(backgroundOf(chosenDate())).toBe(lightPalette.surface);
  });

  test('«Mantener esta fecha» no destella', async () => {
    await renderPlanDetail(catalogWithDates());

    await confirmDate('nov-29');
    await advanceTime(600);

    expect(backgroundOf(chosenDate())).toBe(lightPalette.surface);
  });

  test('la fecha elegida sobrevive a que la ficha se reconstruya (más ancho)', async () => {
    await renderPlanDetail(catalogWithDates());
    await confirmDate('dec-02');
    await settle();

    await setWindowSize(700, 1000);
    await fireEvent.press(screen.getByRole('button', { name: 'Reservar y pagar' }));

    expect(fakeRouter.push).toHaveBeenCalledWith('/checkout/plan-1/dec-02');
  });

  test('plan sin fechas: avisa y no ofrece «Reservar y pagar»; «Ver otros planes» vuelve seguro', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': testPlan() } }));

    expect(bar().getByText('Sin fechas disponibles por ahora')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Reservar y pagar' })).toBeNull();
    expect(screen.queryByTestId('chosen-date')).toBeNull();

    // Abierta en frío no hay historial: en vez de un `pop` que no hace nada, va al catálogo.
    await fireEvent.press(screen.getByRole('button', { name: 'Ver otros planes' }));
    expect(fakeRouter.replace).toHaveBeenCalledWith('/');
  });

  test('todas agotadas: lo mismo que sin fechas', async () => {
    await renderPlanDetail(catalogWithDates([departure('dec-05', 12, 5, 0)]));

    expect(bar().getByText('Sin fechas disponibles por ahora')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Reservar y pagar' })).toBeNull();
  });

  test('error: muestra el aviso y «Reintentar» carga la ficha', async () => {
    const catalog = catalogWithDates();
    catalog.failure = new Error('sin red');
    await renderPlanDetail(catalog);
    expect(screen.getByText('No pudimos cargar el plan')).toBeOnTheScreen();
    expect(screen.getByText('Revisa tu conexión e intenta de nuevo.')).toBeOnTheScreen();

    catalog.failure = null;
    await fireEvent.press(screen.getByText('Reintentar'));

    expect(screen.queryByText('No pudimos cargar el plan')).toBeNull();
    expect(screen.getByRole('button', { name: 'Reservar y pagar' })).toBeOnTheScreen();
    expect(catalog.requestedPlanIds).toEqual(['plan-1', 'plan-1']);
  });

  test('si fallan las reseñas falla toda la ficha', async () => {
    const reviews = new FakeReviews();
    reviews.failure = new Error('sin red');
    await renderPlanDetail(catalogWithDates(), reviews);
    expect(screen.getByText('No pudimos cargar el plan')).toBeOnTheScreen();
  });
});

describe('con reduce motion', () => {
  test('la barra superior aparece de una en el umbral, sin fundido', async () => {
    enableReduceMotion();
    await renderPlanDetail(catalogWithDates());
    const opacity = () =>
      (getAnimatedStyle(screen.getByTestId('plan-top-bar', { includeHiddenElements: true })) as { opacity?: number }).opacity;
    const scrollTo = async (y: number) => {
      await fireEvent.scroll(screen.getByTestId('plan-detail-scroll'), {
        nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 600, height: 3000 }, layoutMeasurement: { width: 600, height: 1000 } },
      });
      await advanceTime(16);
    };

    await scrollTo(213);
    expect(opacity()).toBe(0);
    await scrollTo(214);
    expect(opacity()).toBe(1);
  });

  test('los puntos de la galería cambian de una (sin seguir al dedo)', async () => {
    enableReduceMotion();
    const plan = new Plan({
      id: 'plan-1',
      agencyId: 'ag-1',
      title: 'Guatapé Premium con vuelo panorámico',
      destination: 'Guatapé',
      category: ExperienceCategory.adventure,
      priceCop: 389000,
      status: PlanStatus.published,
      photos: ['https://f.test/1.jpg', 'https://f.test/2.jpg'],
      dates: mockupDates(),
    });
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': plan } }));
    const widthOf = (i: number) =>
      (getAnimatedStyle(screen.getByTestId(`gallery-dot-${i}`, { includeHiddenElements: true })) as { width?: number }).width;
    const swipe = async (x: number) => {
      await fireEvent.scroll(screen.getByTestId('plan-gallery'), {
        nativeEvent: { contentOffset: { x, y: 0 }, contentSize: { width: 1200, height: 340 }, layoutMeasurement: { width: 600, height: 340 } },
      });
      await advanceTime(16);
    };

    await swipe(240);
    expect([widthOf(0), widthOf(1)]).toEqual([18, 6]);
    await swipe(360);
    expect([widthOf(0), widthOf(1)]).toEqual([6, 18]);
  });

  test('la fecha cambia sin destello', async () => {
    enableReduceMotion();
    await renderPlanDetail(catalogWithDates());

    await confirmDate('dec-08');
    await advanceTime(600);

    expect(bar().getByText('Martes 8 de diciembre')).toBeOnTheScreen();
    expect(backgroundOf(chosenDate())).toBe(lightPalette.surface);
  });
});

describe('foto y botones de vidrio (FinalPlan)', () => {
  const photoPlan = (photos: string[]) =>
    new Plan({
      id: 'plan-1',
      agencyId: 'ag-1',
      title: 'Fin de semana en Guatapé — 2 días',
      destination: 'Guatapé',
      category: ExperienceCategory.relax,
      priceCop: 475000,
      status: PlanStatus.published,
      photos,
      dates: mockupDates(),
    });

  test('foto de 340 a todo el ancho: galería paginada con las fotos reales y el degradado de arriba', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': photoPlan(['https://f.test/1.jpg', 'https://f.test/2.jpg']) } }));

    const hero = screen.getByTestId('plan-hero');
    expect(styleOf(hero)).toMatchObject({ height: 340 });
    expect(styleOf(hero).position).not.toBe('absolute');
    // Nodo nativo medible para el container transform (T10).
    expect(hero.props.collapsable).toBe(false);
    const gallery = screen.getByTestId('plan-gallery');
    expect(gallery.props.horizontal).toBe(true);
    expect(gallery.props.pagingEnabled).toBe(true);
    expect(within(gallery).getAllByTestId('plan-photo-image', { includeHiddenElements: true })).toHaveLength(2);
    expect(String(styleOf(screen.getByTestId('plan-hero-gradient', { includeHiddenElements: true })).backgroundImage)).toMatch(
      /^linear-gradient\(180deg/,
    );
  });

  test('la galería (a todo el ancho) baja las principales; la primera muestra la copia de la tarjeta mientras llega', async () => {
    const second = BUCKET_PHOTO.replace('6f1c8f2e', '0a0b0c0d');
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': photoPlan([BUCKET_PHOTO, second]) } }));

    const [first, other] = within(screen.getByTestId('plan-gallery')).getAllByTestId('plan-photo-image', { includeHiddenElements: true });
    expect(first!.props.source).toEqual([{ uri: BUCKET_PHOTO }]);
    expect(first!.props.placeholder).toEqual([{ uri: BUCKET_CARD_PHOTO }]);
    expect(first!.props.placeholderContentFit).toBe('cover');
    // Las demás no las mostró ninguna tarjeta: no se baja su copia.
    expect(other!.props.source).toEqual([{ uri: second }]);
    expect(other!.props.placeholder).toEqual([]);
  });

  describe('indicador de páginas de la galería', () => {
    const THREE = ['https://f.test/1.jpg', 'https://f.test/2.jpg', 'https://f.test/3.jpg'];
    const dot = (i: number) => screen.getByTestId(`gallery-dot-${i}`, { includeHiddenElements: true });
    const shapeOf = (i: number) => {
      const s = getAnimatedStyle(dot(i)) as { width?: number; opacity?: number };
      return { width: s.width, opacity: s.opacity };
    };
    /** Desliza la galería (600 de ancho en estas pruebas) hasta [page] fotos. */
    async function swipeTo(page: number) {
      await fireEvent.scroll(screen.getByTestId('plan-gallery'), {
        nativeEvent: { contentOffset: { x: page * 600, y: 0 }, contentSize: { width: 1800, height: 340 }, layoutMeasurement: { width: 600, height: 340 } },
      });
      await advanceTime(16);
    }

    test('con una sola foto no hay puntos ni etiqueta de foto', async () => {
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': photoPlan(['https://f.test/1.jpg']) } }));

      expect(screen.queryByTestId('gallery-dots', { includeHiddenElements: true })).toBeNull();
      expect(screen.queryByLabelText(/^Foto 1 de/)).toBeNull();
    });

    test('con 3 fotos: tres puntos abajo al centro, sobre lo que tapa la hoja, ocultos al lector; el primero activo', async () => {
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': photoPlan(THREE) } }));

      const dots = screen.getByTestId('gallery-dots', { includeHiddenElements: true });
      expect(styleOf(dots)).toMatchObject({ position: 'absolute', left: 0, right: 0, bottom: 28 + 12, justifyContent: 'center' });
      expect(dots.props.importantForAccessibility).toBe('no-hide-descendants');
      expect(dots.props.accessibilityElementsHidden).toBe(true);
      expect(within(screen.getByTestId('plan-hero')).getByTestId('gallery-dots', { includeHiddenElements: true })).toBeTruthy();
      expect([0, 1, 2].map(shapeOf)).toEqual([
        { width: 18, opacity: 1 },
        { width: 6, opacity: 0.6 },
        { width: 6, opacity: 0.6 },
      ]);
      expect(styleOf(dot(1))).toMatchObject({ height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' });
      expect(String(styleOf(dot(1)).boxShadow)).toMatch(/rgba\(/);
    });

    test('al pasar a otra foto el activo la sigue', async () => {
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': photoPlan(THREE) } }));

      await swipeTo(1);
      expect([0, 1, 2].map(shapeOf)).toEqual([
        { width: 6, opacity: 0.6 },
        { width: 18, opacity: 1 },
        { width: 6, opacity: 0.6 },
      ]);

      await swipeTo(2);
      expect(shapeOf(2)).toEqual({ width: 18, opacity: 1 });
      expect(shapeOf(1)).toEqual({ width: 6, opacity: 0.6 });
    });

    test('a mitad del deslizamiento los dos puntos van a medias (sigue al dedo)', async () => {
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': photoPlan(THREE) } }));

      await swipeTo(0.5);

      expect(shapeOf(0).width).toBeCloseTo(12, 5);
      expect(shapeOf(1).width).toBeCloseTo(12, 5);
    });

    test('cada foto se anuncia «Foto n de total»', async () => {
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': photoPlan(THREE) } }));

      expect(screen.getByLabelText('Foto 1 de 3')).toBeOnTheScreen();
      expect(screen.getByLabelText('Foto 2 de 3').props.accessibilityRole).toBe('image');
      expect(screen.getByLabelText('Foto 3 de 3')).toBeOnTheScreen();
    });
  });

  test('sin fotos: el emoji de la categoría sobre menta', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': photoPlan([]) } }));

    expect(within(screen.getByTestId('plan-hero')).getByTestId('plan-photo-fallback', { includeHiddenElements: true })).toBeTruthy();
  });

  test('«Volver» y comparar: vidrio de 48 a 16 de los bordes, debajo de la barra de estado', async () => {
    await renderPlanDetail(catalogWithDates());

    const back = screen.getByRole('button', { name: 'Volver' });
    const compare = screen.getByRole('button', { name: /^Agregar a comparar: / });
    // Zona segura de arriba de las pruebas: 24 (+ 5, los 52 del mockup sobre sus 47).
    expect(styleOf(back)).toMatchObject({ width: 48, height: 48, backgroundColor: lightPalette.glassButton, position: 'absolute', top: 29, left: 16 });
    expect(styleOf(compare)).toMatchObject({ width: 48, height: 48, backgroundColor: lightPalette.glassButton, position: 'absolute', top: 29, right: 16 });
  });

  test('la galería va DENTRO del scroll de la ficha: foto y hoja suben juntas (en 360 × 640 la foto fija dejaba ~118 dp para leer)', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': photoPlan(['https://f.test/1.jpg', 'https://f.test/2.jpg']) } }), new FakeReviews(), 360);

    const scroll = screen.getByTestId('plan-detail-scroll');
    expect(scroll.props.horizontal).toBeFalsy();
    // Primero la foto y después la hoja, los dos en el mismo scroll vertical.
    expect(within(scroll).getByTestId('plan-hero')).toBeOnTheScreen();
    expect(within(scroll).getByTestId('plan-detail-sheet')).toBeOnTheScreen();
    // La galería sigue siendo un scroll horizontal paginado (otro eje: el vertical no se la come).
    const gallery = within(scroll).getByTestId('plan-gallery');
    expect(gallery.props).toMatchObject({ horizontal: true, pagingEnabled: true });
    // Los botones de vidrio quedan fijos, fuera del scroll.
    expect(within(scroll).queryByRole('button', { name: 'Volver' })).toBeNull();
    expect(within(scroll).queryByRole('button', { name: /^Agregar a comparar: / })).toBeNull();
  });

  test('con la foto bajo la barra de estado los íconos son claros; al subir la hoja, los del tema', async () => {
    await renderPlanDetail(catalogWithDates());
    const statusBar = () => screen.queryByTestId('status-bar', { includeHiddenElements: true });
    // El cruce del umbral llega a React con `scheduleOnRN` (una microtarea): se vacía avanzando el reloj.
    const scrollTo = async (y: number) => {
      await fireEvent.scroll(screen.getByTestId('plan-detail-scroll'), {
        nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 600, height: 3000 }, layoutMeasurement: { width: 600, height: 1000 } },
      });
      await advanceTime(16);
    };

    expect(statusBar()?.props.barStyle).toBe('light');

    // La hoja (y = 312 − scroll) ya pasó la fila de los botones (umbral 214 con la zona segura de 24).
    await scrollTo(312 - 24);
    expect(statusBar()).toBeNull();

    await scrollTo(100);
    expect(statusBar()?.props.barStyle).toBe('light');
  });

  describe('barra superior al scrollear (los botones no quedan sobre el contenido)', () => {
    // Zona segura de arriba de las pruebas: 24 → botones a 29, barra de 82, umbral 312 − 82 − 16 = 214.
    const THRESHOLD = 214;
    const topBar = () => screen.getByTestId('plan-top-bar', { includeHiddenElements: true });
    const opacityOf = (el: Parameters<typeof getAnimatedStyle>[0]) => (getAnimatedStyle(el) as { opacity?: number }).opacity;
    async function scrollTo(y: number) {
      await fireEvent.scroll(screen.getByTestId('plan-detail-scroll'), {
        nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 600, height: 3000 }, layoutMeasurement: { width: 600, height: 1000 } },
      });
      await advanceTime(16);
    }

    test('capa fija arriba, detrás de los botones: alto de la fila, fondo y borde hairline de la paleta', async () => {
      await renderPlanDetail(catalogWithDates());

      const bar = topBar();
      expect(within(screen.getByTestId('plan-detail-scroll')).queryByTestId('plan-top-bar', { includeHiddenElements: true })).toBeNull();
      expect(styleOf(bar)).toMatchObject({
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 82,
        backgroundColor: lightPalette.background,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: lightPalette.border,
      });
      const buttonZ = styleOf(screen.getByRole('button', { name: 'Volver' })).zIndex as number;
      expect(styleOf(bar).zIndex as number).toBeLessThan(buttonZ);
    });

    test('opacidad 0 con la foto debajo y 1 pasado el umbral; los íconos de la barra de estado cambian en el mismo', async () => {
      await renderPlanDetail(catalogWithDates());
      const statusBar = () => screen.queryByTestId('status-bar', { includeHiddenElements: true });

      expect(opacityOf(topBar())).toBe(0);

      await scrollTo(THRESHOLD - 20);
      expect(opacityOf(topBar())).toBe(0);
      expect(statusBar()?.props.barStyle).toBe('light');

      await scrollTo(THRESHOLD);
      expect(opacityOf(topBar())).toBeCloseTo(0.5, 5);
      expect(statusBar()).toBeNull();

      await scrollTo(THRESHOLD + 20);
      expect(opacityOf(topBar())).toBe(1);

      await scrollTo(0);
      expect(opacityOf(topBar())).toBe(0);
      expect(statusBar()?.props.barStyle).toBe('light');
    });

    test('el título del plan en una línea entre los botones, con la misma opacidad (el lector ya lo tiene en la hoja)', async () => {
      await renderPlanDetail(catalogWithDates());

      const title = within(topBar()).getByText('Santa Fe termal', { includeHiddenElements: true });
      expect(title.props.numberOfLines).toBe(1);
      // En la fila de los botones (29, 48 de alto), entre los dos.
      expect(styleOf(within(topBar()).getByTestId('plan-top-bar-title', { includeHiddenElements: true }))).toMatchObject({
        position: 'absolute',
        top: 29,
        height: 48,
        left: 16 + 48 + 12,
        right: 16 + 48 + 12,
      });
      expect(topBar().props.importantForAccessibility).toBe('no-hide-descendants');
      expect(screen.queryAllByText('Santa Fe termal')).toHaveLength(1);
    });
  });

  test('mientras carga o con error no hay foto: la barra de estado es la del tema', async () => {
    const catalog = catalogWithDates();
    catalog.failure = new Error('sin red');
    await renderPlanDetail(catalog);

    expect(screen.queryByTestId('status-bar', { includeHiddenElements: true })).toBeNull();
  });

  test('la hoja monta 28 sobre el final de la foto (y = 312 con scroll 0) con las esquinas de 28', async () => {
    await renderPlanDetail(catalogWithDates());

    expect(styleOf(screen.getByTestId('plan-detail-sheet'))).toMatchObject({
      marginTop: -28,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      backgroundColor: lightPalette.background,
    });
  });

  test('mientras carga ya se puede volver; el marcador tiene la forma de la ficha y no se lee', async () => {
    const catalog = catalogWithDates();
    catalog.gate = createGate();
    await renderPlanDetail(catalog);

    expect(screen.getByTestId('plan-detail-skeleton', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('plan-detail-skeleton')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace).toHaveBeenCalledWith('/');
    expect(screen.queryByRole('button', { name: /^Agregar a comparar: / })).toBeNull();
  });
});

describe('volver', () => {
  test('sin historial «Volver» lleva al catálogo; con historial, atrás', async () => {
    await renderPlanDetail(catalogWithDates());
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace).toHaveBeenCalledWith('/');

    fakeRouter.canGoBack.mockImplementation(() => true);
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.back).toHaveBeenCalled();
  });

  test('con error también se puede volver', async () => {
    const catalog = catalogWithDates();
    catalog.failure = new Error('sin red');
    await renderPlanDetail(catalog);

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace).toHaveBeenCalledWith('/');
  });
});

describe('comparar desde la ficha (la selección de Explorar)', () => {
  // Con la ficha todavía montada: la selección y el aviso avisan a la pantalla.
  afterEach(async () => {
    await act(() => {
      clearCompared();
      hideSnackbar();
    });
  });

  test('«Agregar a comparar» lo suma a la selección y pasa a «Quitar de comparar»', async () => {
    await renderPlanDetail(catalogWithDates());

    await fireEvent.press(screen.getByRole('button', { name: /^Agregar a comparar: / }));

    expect(compareSelection().map((p) => p.id)).toEqual(['plan-1']);
    const remove = screen.getByRole('button', { name: /^Quitar de comparar: / });
    expect(remove.props.accessibilityState).toMatchObject({ selected: true });
    expect(styleOf(remove).backgroundColor).toBe(lightPalette.inverse);
  });

  test('si ya estaba elegido (desde Explorar) se ve así y se puede quitar', async () => {
    toggleCompared(testPlan({ id: 'plan-1' }));
    await renderPlanDetail(catalogWithDates());

    await fireEvent.press(screen.getByRole('button', { name: /^Quitar de comparar: / }));

    expect(compareSelection()).toEqual([]);
    expect(screen.getByRole('button', { name: /^Agregar a comparar: / })).toBeOnTheScreen();
  });

  test('con la selección llena no se agrega y lo avisa', async () => {
    ['a', 'b', 'c'].forEach((id) => toggleCompared(testPlan({ id })));
    await renderPlanDetail(catalogWithDates());

    await fireEvent.press(screen.getByRole('button', { name: /^Agregar a comparar: / }));

    expect(compareSelection().map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(screen.getByText('Puedes comparar hasta 3 planes a la vez.')).toBeOnTheScreen();
  });
});

describe('«Compartir plan»', () => {
  afterEach(async () => {
    await act(() => hideSnackbar());
  });
  const shareButton = () => within(screen.getByTestId('plan-detail-column')).getByRole('button', { name: 'Compartir plan' });

  test('va en la hoja, debajo del título y antes de la agencia', async () => {
    const agency = new Agency({
      id: 'ag-1',
      name: 'Rutas de Antioquia Cultural',
      rntNumber: '12345',
      commercialRegistration: '999',
      verificationStatus: VerificationStatus.pending,
    });
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': new Plan({ ...testPlan(), agency }) } }));

    const column = within(screen.getByTestId('plan-detail-column'));
    expect(within(shareButton()).getByTestId('icon-share', { includeHiddenElements: true })).toBeTruthy();
    expect(shareButton().props.accessibilityHint).toBe('Abre las opciones para compartir');
    expect(column.getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual([
      'Compartir plan',
      'Rutas de Antioquia Cultural, RNT 12345',
    ]);
  });

  test('tocarlo abre el menú del sistema con el texto de este plan', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    await renderPlanDetail(catalogWithDates());

    await fireEvent.press(shareButton());

    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0]![0]).toMatchObject({ message: expect.stringContaining('Santa Fe termal, en ') });
  });

  test('si no se puede compartir, lo avisa en la ficha', async () => {
    jest.spyOn(Share, 'share').mockRejectedValue(new Error('Share is not supported in this browser'));
    await renderPlanDetail(catalogWithDates());

    await fireEvent.press(shareButton());
    await act(async () => {});

    expect(screen.getByText('No pudimos abrir las opciones para compartir.')).toBeOnTheScreen();
  });

  test('mientras carga o con error no está: todavía no hay plan que compartir', async () => {
    const catalog = catalogWithDates();
    catalog.failure = new Error('sin red');
    await renderPlanDetail(catalog);

    expect(screen.queryByRole('button', { name: 'Compartir plan' })).toBeNull();
  });
});

describe('contenido de la hoja (FinalPlan)', () => {
  const policy = 'Cancelación gratuita hasta 168 horas antes. Menos de 168 horas: reembolso del 50 %.';
  const fullPlan = (overrides: Partial<ConstructorParameters<typeof Plan>[0]> = {}) =>
    new Plan({
      id: 'plan-1',
      agencyId: 'ag-1',
      title: 'Fin de semana en Guatapé — 2 días',
      destination: 'Guatapé',
      category: ExperienceCategory.relax,
      durationText: '2 días / 1 noche',
      priceCop: 475000,
      status: PlanStatus.published,
      averageRating: 4.5,
      reviewsCount: 6,
      description: 'Dos días con hospedaje frente al embalse.',
      includes: ['Transporte ida y vuelta', '1 noche frente al embalse'],
      includesTransport: true,
      itinerary: [new ItineraryStep({ day: 1, time: '08:00', activity: 'Salida' }), new ItineraryStep({ day: 2, time: '14:00', activity: 'Regreso' })],
      meetingPoint: 'Parque El Poblado, entrada principal',
      cancellationPolicy: policy,
      dates: mockupDates(),
      ...overrides,
    });
  const column = () => within(screen.getByTestId('plan-detail-column'));

  test('chips de categoría (menta), duración y lugar, y el título como encabezado de 26', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': fullPlan() } }));

    expect(styleOf(screen.getByTestId('plan-chip-category'))).toMatchObject({ backgroundColor: lightPalette.tonal, height: 30 });
    expect(styleOf(column().getByText('Relax')).color).toBe(lightPalette.ink);
    expect(styleOf(screen.getByTestId('plan-chip-duration'))).toMatchObject({ backgroundColor: lightPalette.surface, borderColor: lightPalette.borderStrong });
    expect(within(screen.getByTestId('plan-chip-duration')).getByText('2 días / 1 noche')).toBeOnTheScreen();
    expect(within(screen.getByTestId('plan-chip-place')).getByText('Guatapé')).toBeOnTheScreen();
    const title = column().getByRole('header', { name: 'Fin de semana en Guatapé — 2 días' });
    expect(styleOf(title)).toMatchObject({ fontSize: 26, fontFamily: 'Manrope_800ExtraBold' });
  });

  test('puntaje: ★ 4.5 · 6 reseñas verificadas (y en singular con una)', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': fullPlan() } }));
    expect(column().getByText('4.5')).toBeOnTheScreen();
    expect(column().getByText('6 reseñas verificadas')).toBeOnTheScreen();
  });

  test('una sola reseña: «1 reseña verificada»', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': fullPlan({ reviewsCount: 1, averageRating: 5 }) } }));
    expect(column().getByText('1 reseña verificada')).toBeOnTheScreen();
  });

  test('secciones en el orden del mockup, con sus títulos como encabezados', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': fullPlan() } }));

    const headers = column()
      .getAllByRole('header')
      .map(textOf);
    expect(headers).toEqual([
      'Fin de semana en Guatapé — 2 días',
      'La experiencia',
      'Incluye',
      'Itinerario',
      // Un plan de dos días: cada día con su encabezado dentro del itinerario.
      'Día 1',
      'Día 2',
      'Punto de encuentro',
      'Política de cancelación',
      // Las reseñas al final (OK-7: el mockup no las dibuja).
      'Reseñas verificadas (6)',
    ]);
    expect(column().getByText('Dos días con hospedaje frente al embalse.')).toBeOnTheScreen();
    expect(column().getByText('Parque El Poblado, entrada principal')).toBeOnTheScreen();
  });

  test('Incluye: un chip con check por cada texto del plan', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': fullPlan() } }));

    const chips = screen.getAllByTestId('includes-chip');
    expect(chips.map((c) => textOf(within(c).getByText(/./)))).toEqual(['Transporte ida y vuelta', '1 noche frente al embalse']);
    expect(styleOf(chips[0]!)).toMatchObject({ borderRadius: 12, backgroundColor: lightPalette.surface, borderColor: lightPalette.border });
    expect(within(chips[0]!).getByTestId('icon-check', { includeHiddenElements: true })).toBeTruthy();
    // «Transporte» del indicador no se repite: ya lo dice el texto.
    expect(column().queryByText('Transporte')).toBeNull();
  });

  test('Incluye sin textos: los indicadores de transporte, comida y hospedaje', async () => {
    await renderPlanDetail(
      new FakeCatalogRepository({
        details: { 'plan-1': fullPlan({ includes: [], includesTransport: true, includesFood: true, includesLodging: false }) },
      }),
    );

    expect(screen.getAllByTestId('includes-chip').map((c) => textOf(within(c).getByText(/./)))).toEqual(['Transporte', 'Comida']);
  });

  test('itinerario en una tarjeta: hora y actividad', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': fullPlan() } }));

    const card = within(screen.getByTestId('itinerary-card'));
    expect(card.getByText('08:00')).toBeOnTheScreen();
    expect(card.getByText('Salida')).toBeOnTheScreen();
    expect(styleOf(screen.getByTestId('itinerary-card'))).toMatchObject({ borderRadius: 20, backgroundColor: lightPalette.surface });
  });

  describe('itinerario por días', () => {
    const cardTexts = () =>
      within(screen.getByTestId('itinerary-card'))
        .getAllByText(/./)
        .map(textOf);

    test('varios días: «Día 1», «Día 2» como encabezados y cada día ordenado por hora', async () => {
      const itinerary = [
        new ItineraryStep({ day: 2, time: '13:00', activity: 'Regreso' }),
        new ItineraryStep({ day: 1, time: '11:00', activity: 'Piedra del Peñol' }),
        new ItineraryStep({ day: 2, time: '06:30', activity: 'Amanecer en el embalse' }),
        new ItineraryStep({ day: 1, time: '07:30', activity: 'Salida desde Medellín' }),
      ];
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': fullPlan({ itinerary }) } }));

      expect(cardTexts()).toEqual([
        'Día 1',
        '07:30',
        'Salida desde Medellín',
        '11:00',
        'Piedra del Peñol',
        'Día 2',
        '06:30',
        'Amanecer en el embalse',
        '13:00',
        'Regreso',
      ]);
      const card = within(screen.getByTestId('itinerary-card'));
      expect(card.getByRole('header', { name: 'Día 1' })).toBeOnTheScreen();
      expect(styleOf(card.getByText('Día 2'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
      // La línea de tiempo une los pasos de cada día: termina en el último de cada uno.
      expect(screen.getAllByTestId('itinerary-line')).toHaveLength(2);
    });

    test('desde las filas viejas («Día 1 - 07:30»): el día va al encabezado y la hora sale limpia', async () => {
      const plan = Plan.fromMap({
        id: 'plan-1',
        agency_id: 'ag-1',
        titulo: 'Fin de semana en Guatapé',
        destino: 'Guatapé',
        precio_cop: 475000,
        estado: 'publicado',
        itinerario: [
          { hora: 'Día 1 - 07:30', actividad: 'Salida' },
          { hora: 'Dia 2 – 13:00', actividad: 'Regreso' },
        ],
      });
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': new Plan({ ...plan, dates: mockupDates() }) } }));

      expect(cardTexts()).toEqual(['Día 1', '07:30', 'Salida', 'Día 2', '13:00', 'Regreso']);
    });

    test('un plan de un día: sin encabezados de día, ordenado por hora, como siempre', async () => {
      const itinerary = [
        new ItineraryStep({ time: '09:00', activity: 'Desayuno' }),
        new ItineraryStep({ time: '06:00', activity: 'Salida' }),
      ];
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': fullPlan({ itinerary }) } }));

      expect(cardTexts()).toEqual(['06:00', 'Salida', '09:00', 'Desayuno']);
      expect(within(screen.getByTestId('itinerary-card')).queryAllByRole('header')).toEqual([]);
      expect(screen.getAllByTestId('itinerary-line')).toHaveLength(1);
    });
  });

  describe('«Cómo llegar» al punto de encuentro', () => {
    const DIRECTIONS = 'Cómo llegar al punto de encuentro';
    const URL = 'https://www.google.com/maps/dir/?api=1&destination=6.208700%2C-75.567600';
    const withCoordinates = () => fullPlan({ meetingPointCoordinates: { latitude: 6.2087, longitude: -75.5676 } });

    afterEach(async () => {
      await act(() => hideSnackbar());
    });
    // `Linking.openURL` ya es un `jest.fn` del preset (`spyOn` devuelve ese mismo): sus llamadas
    // sobreviven a `restoreAllMocks`, así que se limpian para no contarlas en otras pruebas.
    afterEach(() => jest.spyOn(Linking, 'openURL').mockClear());

    test('con coordenadas: botón de texto «Cómo llegar» bajo la dirección, con lo que hace para el lector', async () => {
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': withCoordinates() } }));

      const button = column().getByRole('button', { name: DIRECTIONS });
      expect(button.props.accessibilityHint).toBe('Abre Google Maps con la ruta');
      expect(within(button).getByText('Cómo llegar', { includeHiddenElements: true })).toBeTruthy();
      expect(styleOf(within(button).getByText('Cómo llegar', { includeHiddenElements: true }))).toMatchObject({
        fontFamily: 'Manrope_700Bold',
        ...linkStyle(lightPalette),
      });
      expect(within(button).getByTestId('icon-navigation', { includeHiddenElements: true })).toBeTruthy();
    });

    test('tocarlo abre las rutas de Google Maps hasta el punto', async () => {
      const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': withCoordinates() } }));

      await fireEvent.press(column().getByRole('button', { name: DIRECTIONS }));

      expect(openURL).toHaveBeenCalledTimes(1);
      expect(openURL).toHaveBeenCalledWith(URL);
    });

    test('si no se puede abrir, lo avisa', async () => {
      jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('No Activity found to handle Intent'));
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': withCoordinates() } }));

      await fireEvent.press(column().getByRole('button', { name: DIRECTIONS }));
      await act(async () => {});

      expect(screen.getByText('No pudimos abrir Google Maps. Busca el punto de encuentro en tu app de mapas.')).toBeOnTheScreen();
    });

    test('sin coordenadas: solo la dirección, como siempre', async () => {
      await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': fullPlan() } }));

      expect(column().getByText('Parque El Poblado, entrada principal')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: DIRECTIONS })).toBeNull();
      expect(screen.queryByText('Cómo llegar')).toBeNull();
    });
  });

  test('política de cancelación: la sección teñida de la ficha', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': fullPlan() } }));

    const card = screen.getByTestId('cancellation-card');
    expect(styleOf(card)).toMatchObject({ backgroundColor: lightPalette.mint, borderRadius: 18 });
    expect(within(card).getByText(policy)).toBeOnTheScreen();
  });

  test('sin descripción, incluye, itinerario, punto de encuentro ni política: no hay secciones vacías', async () => {
    await renderPlanDetail(
      new FakeCatalogRepository({
        details: {
          'plan-1': fullPlan({
            description: '',
            includes: [],
            includesTransport: false,
            itinerary: [],
            meetingPoint: '',
            cancellationPolicy: '',
            reviewsCount: 0,
          }),
        },
      }),
    );

    expect(column().getAllByRole('header')).toHaveLength(1);
  });

  test('en oscuro la hoja y la barra usan la paleta oscura', async () => {
    await setWindowSize(390, 844);
    await renderScreen(<PlanDetailView planId="plan-1" />, {
      dependencies: testDependencies({ catalog: new FakeCatalogRepository({ details: { 'plan-1': fullPlan() } }), reviews: new FakeReviews() as never }),
      mode: 'dark',
    });

    expect(styleOf(screen.getByTestId('plan-detail-sheet')).backgroundColor).toBe(darkPalette.background);
    expect(styleOf(screen.getByTestId('booking-bar')).backgroundColor).toBe(darkPalette.surface);
    expect(styleOf(screen.getByTestId('cancellation-card')).backgroundColor).toBe(darkPalette.mint);
  });
});

describe('tarjeta de la agencia (detalle_agencia_test)', () => {
  const planWithAgency = ({ logoUrl = null, verified = true }: { logoUrl?: string | null; verified?: boolean } = {}) =>
    new Plan({
      id: 'plan-1',
      agencyId: 'ag-rutas',
      title: 'Comuna 13 y memoria',
      destination: 'Medellín',
      category: ExperienceCategory.culture,
      priceCop: 120000,
      status: PlanStatus.published,
      agency: new Agency({
        id: 'ag-rutas',
        name: 'Rutas de Antioquia Cultural',
        rntNumber: '12345',
        commercialRegistration: '999',
        verificationStatus: verified ? VerificationStatus.verified : VerificationStatus.pending,
        rntValidUntil: new Date(Date.now() + 365 * 24 * 3600 * 1000),
        logoUrl,
      }),
    });
  const card = () => within(screen.getByTestId('plan-agency-card'));

  test('sin logo: iniciales «RA» sobre la tinta, sin pedir imagen', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': planWithAgency() } }));

    expect(card().getByText('RA')).toBeOnTheScreen();
    expect(card().queryByTestId('agency-avatar-logo')).toBeNull();
    expect(card().getByTestId('agency-avatar-initials')).toHaveStyle({ backgroundColor: lightPalette.inverse });
  });

  test('con logo_url: muestra la imagen', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': planWithAgency({ logoUrl: 'https://logos.test/rutas.png' }) } }));
    expect(card().getByTestId('agency-avatar-logo')).toBeTruthy();
  });

  test('verificada: «Verificada RNT 12345» en la marca, con el escudo', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': planWithAgency() } }));

    const seal = card().getByText('Verificada RNT 12345');
    expect(styleOf(seal).color).toBe(lightPalette.brand);
    expect(card().getByTestId('icon-shield-check', { includeHiddenElements: true })).toBeTruthy();
    expect(styleOf(screen.getByTestId('plan-agency-card'))).toMatchObject({ borderRadius: 20, backgroundColor: lightPalette.surface });
  });

  test('sin verificar: solo el RNT, sin sello', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': planWithAgency({ verified: false }) } }));

    expect(card().getByText('RNT 12345')).toBeOnTheScreen();
    expect(card().queryByText(/Verificada/)).toBeNull();
    expect(card().queryByTestId('icon-shield-check', { includeHiddenElements: true })).toBeNull();
  });

  test('PRESERVE: abre la página de la agencia', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': planWithAgency() } }));

    expect(screen.getByRole('button', { name: 'Rutas de Antioquia Cultural, Verificada RNT 12345' })).toBeOnTheScreen();
    await fireEvent.press(card().getByText('Rutas de Antioquia Cultural'));
    expect(fakeRouter.push).toHaveBeenCalledWith('/agencia/ag-rutas');
  });
});

describe('reseñas al final de la hoja (OK-7)', () => {
  const planWithReviews = (reviewsCount = 4, agency: Agency | null = null) =>
    new Plan({
      id: 'plan-1',
      agencyId: 'ag-1',
      title: 'Santa Fe termal',
      destination: 'Santa Fe de Antioquia',
      category: ExperienceCategory.culture,
      priceCop: 178000,
      status: PlanStatus.published,
      reviewsCount,
      averageRating: 4.5,
      cancellationPolicy: 'Cancelación gratuita hasta 48 horas antes.',
      agency,
    });
  const makeReview = (id: string, name: string | null, comment: string | null = null, reply: ReviewReply | null = null) =>
    new PublicReview({
      id,
      planId: 'plan-1',
      planTitle: 'Santa Fe termal',
      rating: 5,
      createdAt: new Date(2026, 9, 1),
      authorName: name,
      comment,
      reply,
    });
  const avatars = () => screen.getAllByTestId('review-avatar');
  const avatarsWith = (text: string) => avatars().filter((a) => within(a).queryByText(text) !== null);

  async function renderWithReviews(list: PublicReview[], reviewsCount = 4, agency: Agency | null = null) {
    await renderPlanDetail(
      new FakeCatalogRepository({ details: { 'plan-1': planWithReviews(reviewsCount, agency) } }),
      new FakeReviews(list),
    );
  }

  describe('respuesta de la agencia', () => {
    const thermalAgency = new Agency({
      id: 'ag-1',
      name: 'Termales de Occidente',
      rntNumber: '1',
      commercialRegistration: '1',
      verificationStatus: VerificationStatus.pending,
    });
    const thanks = new ReviewReply({ text: 'Gracias, Ana. ¡Vuelve pronto!', createdAt: utcDate(2026, 10, 2, 15) });

    test('va debajo de la reseña que responde, con el nombre de la agencia del plan', async () => {
      await renderWithReviews([makeReview('1', 'ana', 'Muy bien', thanks), makeReview('2', 'luis', 'Bien')], 4, thermalAgency);

      const [answered, plain] = screen.getAllByTestId('review-item');
      expect(within(answered!).getByText('Respuesta de Termales de Occidente')).toBeOnTheScreen();
      expect(within(answered!).getByText('Gracias, Ana. ¡Vuelve pronto!')).toBeOnTheScreen();
      expect(within(answered!).getByText('2 de octubre de 2026')).toBeOnTheScreen();
      expect(within(plain!).queryByTestId('review-reply')).toBeNull();
    });

    test('si el plan no trae la agencia: «Respuesta de la agencia»', async () => {
      await renderWithReviews([makeReview('1', 'ana', 'Muy bien', thanks)]);

      expect(within(screen.getByTestId('review-reply')).getByText('Respuesta de la agencia')).toBeOnTheScreen();
    });

    test('no hay cómo responder desde la app (el viajero solo la lee)', async () => {
      await renderWithReviews([makeReview('1', 'ana', 'Muy bien', thanks)], 4, thermalAgency);

      expect(within(screen.getByTestId('review-item')).queryAllByRole('button')).toHaveLength(0);
      expect(screen.queryByText(/Responder/)).toBeNull();
    });
  });

  test('nombre vacío: no lanza y muestra «V» y «Viajero»', async () => {
    await renderWithReviews([makeReview('1', '', 'Muy bien')]);

    expect(avatarsWith('V')).toHaveLength(1);
    expect(screen.getByText('Viajero')).toBeOnTheScreen();
    expect(screen.getByText('Muy bien')).toBeOnTheScreen();
  });

  test('nombre en blanco se trata como sin nombre', async () => {
    await renderWithReviews([makeReview('1', '   ')]);

    expect(avatarsWith('V')).toHaveLength(1);
    expect(screen.getByText('Viajero')).toBeOnTheScreen();
  });

  test('PRESERVE: con nombre, la inicial va en mayúscula; sin nombre, «V»', async () => {
    await renderWithReviews([makeReview('1', 'ana'), makeReview('2', null)]);

    expect(avatarsWith('A')).toHaveLength(1);
    expect(screen.getByText('ana')).toBeOnTheScreen();
    expect(avatarsWith('V')).toHaveLength(1);
    expect(screen.getByText('Viajero')).toBeOnTheScreen();
  });

  test('la inicial no parte un emoji', async () => {
    await renderWithReviews([makeReview('1', '🌿Ana')]);
    expect(avatarsWith('🌿')).toHaveLength(1);
  });

  test('título con el total, sello de reseña verificada y las estrellas con su puntaje', async () => {
    await renderWithReviews([makeReview('1', 'ana')], 7);

    expect(screen.getByRole('header', { name: 'Reseñas verificadas (7)' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Reseña verificada: solo quien compró puede opinar')).toBeOnTheScreen();
    expect(screen.getByLabelText('5 de 5 estrellas')).toBeOnTheScreen();
  });

  test('van al final de la hoja, después de la política de cancelación', async () => {
    await renderWithReviews([makeReview('1', 'ana')]);

    const headers = within(screen.getByTestId('plan-detail-column'))
      .getAllByRole('header')
      .map(textOf);
    expect(headers.slice(-2)).toEqual(['Política de cancelación', 'Reseñas verificadas (4)']);
  });

  test('con reseñas en el plan pero ninguna recibida: «Carga al volver a abrir…»', async () => {
    await renderWithReviews([], 3);
    expect(screen.getByRole('header', { name: 'Reseñas verificadas (3)' })).toBeOnTheScreen();
    expect(screen.getByText('Carga al volver a abrir…')).toBeOnTheScreen();
  });

  test('cada reseña con su día («1 oct»); sin enlace al plan: ya se está en él', async () => {
    // 10:00 del 1 de octubre en Bogotá.
    const review = new PublicReview({ ...makeReview('1', 'Laura V.', 'Muy bien'), createdAt: utcDate(2026, 10, 1, 15) });
    await renderWithReviews([review]);

    const item = within(screen.getByTestId('review-item'));
    expect(item.getByTestId('review-date')).toHaveTextContent('1 oct');
    expect(item.getByText('Laura V.')).toBeOnTheScreen();
    expect(item.queryByTestId('review-plan-link')).toBeNull();
    expect(item.queryByText('Reseña del plan')).toBeNull();
  });

  test('sin reseñas no hay sección', async () => {
    await renderWithReviews([], 0);
    expect(screen.queryByText(/Reseñas verificadas/)).toBeNull();
  });
});

describe('orden de la pantalla (detalle_scroll_test)', () => {
  const policy = 'Cancelación gratuita hasta 48 horas antes.';
  const longPlan = () =>
    new Plan({
      id: 'plan-1',
      agencyId: 'ag-1',
      title: 'Santa Fe termal',
      destination: 'Santa Fe de Antioquia',
      category: ExperienceCategory.culture,
      priceCop: 178000,
      status: PlanStatus.published,
      cancellationPolicy: policy,
      description: 'Aguas termales y pueblo patrimonio.',
      includes: ['Guía bilingüe'],
      meetingPoint: 'Parque de Santa Fe',
      itinerary: Array.from({ length: 12 }, (_, i) => new ItineraryStep({ time: `${String(i + 6).padStart(2, '0')}:00`, activity: `Parada ${i + 6}` })),
      dates: [departure('f-1', 11, 29, 20)],
    });

  test('la barra de reserva va DESPUÉS del contenido desplazable (no encima): el final queda sobre ella', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': longPlan() } }));

    const view = screen.getByTestId('screen-PlanDetailView');
    const content = within(screen.getByTestId('plan-detail-scroll'));
    // Lo último del contenido está en el scroll; la barra con la fecha, fuera de él.
    expect(content.getByText(policy)).toBeOnTheScreen();
    expect(within(screen.getByTestId('plan-detail-content')).queryByTestId('booking-bar')).toBeNull();
    expect(within(view).getByTestId('chosen-date')).toBeOnTheScreen();
    expect(screen.getByTestId('booking-bar')).not.toHaveStyle({ position: 'absolute' });
    expect(screen.getByRole('button', { name: 'Reservar y pagar' })).toBeOnTheScreen();
  });

  test('itinerario: la línea de tiempo termina en el último paso (12 pasos, 11 tramos)', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': longPlan() } }));

    expect(screen.getAllByTestId('itinerary-line')).toHaveLength(11);
    expect(screen.getByText('Parada 17')).toBeOnTheScreen();
  });
});

describe('pantallas anchas', () => {
  test('en web ancha (1280) el contenido va en una columna centrada de 720 como máximo', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': testPlan() } }), new FakeReviews(), 1280);

    expect(screen.getByTestId('plan-detail-column')).toHaveStyle({ maxWidth: 720, width: '100%', alignSelf: 'center' });
  });

  test('en el celular (375) la columna ocupa el ancho con los márgenes del mockup (24 arriba, 20 a los lados)', async () => {
    await renderPlanDetail(new FakeCatalogRepository({ details: { 'plan-1': testPlan() } }), new FakeReviews(), 375);

    expect(screen.getByTestId('plan-detail-column')).toHaveStyle({ paddingLeft: 20, paddingRight: 20, paddingTop: 24 });
  });
});
