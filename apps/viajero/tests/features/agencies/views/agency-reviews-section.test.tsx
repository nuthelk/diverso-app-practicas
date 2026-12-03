import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { AgencySummary, ExperienceCategory, Plan, PlanStatus, RatingDistribution, ReviewReply, utcDate } from '@/core';
import { AgencyView } from '@/features/agencies/views/AgencyView';
import { darkPalette, lightPalette, type ThemeMode } from '@/ui/theme';

import { FakeCatalogRepository, FakeReviews, testReview } from '../../../support/fake-catalog-repository';
import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { createGate } from '../../../support/gate';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { settleScreen } from '../../bookings/support';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * «Reseñas verificadas» en la página de la agencia (debajo de «Planes publicados»): la tarjeta con el
 * puntaje grande y las barras de 5 a 1, las 3 reseñas más recientes de sus planes (cada una dice de
 * qué plan es y abre su ficha) y «Ver las N reseñas» → `/agencia/:id/resenas`. Sin reseñas no hay
 * sección; si fallan, un aviso corto que no rompe la página.
 */

const plan = (id: string, title: string) =>
  new Plan({
    id,
    agencyId: 'ag-guatape',
    title,
    destination: 'Guatapé',
    category: ExperienceCategory.nature,
    priceCop: 475000,
    status: PlanStatus.published,
    averageRating: 4.5,
    reviewsCount: 6,
  });

const PLANS = [plan('p-1', 'Guatapé clásico'), plan('p-2', 'Malecón y lancha')];

const guatape = new AgencySummary({
  id: 'ag-guatape',
  name: 'Guatapé Destinos SAS',
  city: 'Guatapé',
  planCount: 2,
  rating: 4.6,
  reviewsTotal: 20,
});

const LATEST = [
  testReview({ id: 'r1', planId: 'p-1', planTitle: 'Guatapé clásico', authorName: 'Laura V.', comment: 'El guía fue lo mejor.', planPhotoUrl: 'https://fotos.test/p1.jpg' }),
  testReview({
    id: 'r2',
    planId: 'p-2',
    planTitle: 'Malecón y lancha',
    authorName: 'Andrés G.',
    rating: 4,
    reply: new ReviewReply({ text: 'Gracias, Andrés.', createdAt: utcDate(2026, 11, 20, 15) }),
  }),
  testReview({ id: 'r3', planId: 'p-1', planTitle: 'Guatapé clásico', authorName: 'Viajero', rating: 3 }),
  testReview({ id: 'r4', planId: 'p-1', planTitle: 'Guatapé clásico', authorName: 'Sofía R.' }),
];

const DISTRIBUTION = new RatingDistribution({ 5: 13, 4: 4, 3: 1, 2: 0, 1: 2 });

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
/** Texto de un elemento anfitrión (sus hijos de texto, en orden). */
type HostNode = { children: (string | HostNode)[] };
const textOf = (el: unknown): string => (el as HostNode).children.map((c) => (typeof c === 'string' ? c : textOf(c))).join('');
const section = () => within(screen.getByTestId('agency-reviews'));

function testCatalog(agency = guatape) {
  return new FakeCatalogRepository({ publicAgencies: [agency], plansByAgency: { [agency.id]: PLANS } });
}

function testReviews() {
  return new FakeReviews([], { byAgency: { 'ag-guatape': LATEST }, distributions: { 'ag-guatape': DISTRIBUTION } });
}

async function renderPage({
  catalog = testCatalog(),
  reviews = testReviews(),
  mode = 'light',
}: { catalog?: FakeCatalogRepository; reviews?: FakeReviews; mode?: ThemeMode } = {}) {
  await renderScreen(<AgencyView agencyId="ag-guatape" />, { dependencies: testDependencies({ catalog, reviews: reviews as never }), mode });
  await settleScreen();
  return { catalog, reviews };
}

beforeEach(async () => {
  resetFakeRouter();
  await setWindowSize(390, 844);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(async () => {
  await restoreWindowSize();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('sección «Reseñas verificadas»', () => {
  test('va después de «Planes publicados», con el total de la agencia, 18/800', async () => {
    await renderPage();

    const headers = within(screen.getByTestId('agency-column'))
      .getAllByRole('header')
      .map(textOf);
    const plansAt = headers.findIndex((h) => h.startsWith('Planes publicados'));
    expect(headers.slice(plansAt)).toEqual(['Planes publicados (2)', 'Reseñas verificadas (20)']);
    expect(styleOf(screen.getByRole('header', { name: 'Reseñas verificadas (20)' }))).toMatchObject({
      fontSize: 18,
      fontFamily: 'Manrope_800ExtraBold',
      color: lightPalette.ink,
    });
  });

  test('«Ver todas» (de la marca) abre todas las reseñas de la agencia', async () => {
    await renderPage();

    expect(styleOf(section().getByText('Ver todas'))).toMatchObject({ color: lightPalette.brand, fontFamily: 'Manrope_700Bold' });
    await fireEvent.press(screen.getByRole('button', { name: 'Ver todas las reseñas de Guatapé Destinos SAS' }));
    expect(fakeRouter.push).toHaveBeenCalledWith('/agencia/ag-guatape/resenas');
  });

  test('pide las 3 más recientes y la distribución de esa agencia', async () => {
    const { reviews } = await renderPage();

    expect(reviews.agencyQueries).toEqual([{ agencyId: 'ag-guatape', planId: null, limit: 3, offset: 0 }]);
    expect(reviews.distributionQueries).toEqual(['ag-guatape']);
  });
});

describe('tarjeta del puntaje', () => {
  test('tarjeta `surface` con borde de 1, radio 22 y 16 de aire', async () => {
    await renderPage();

    expect(styleOf(screen.getByTestId('agency-rating-summary'))).toMatchObject({
      backgroundColor: lightPalette.surface,
      borderColor: lightPalette.border,
      borderWidth: 1,
      borderRadius: 22,
      padding: 16,
    });
  });

  test('a la izquierda el puntaje grande (40/800), 5 estrellas y «20 reseñas», leídos como un grupo', async () => {
    await renderPage();

    const score = within(screen.getByTestId('agency-rating-score'));
    expect(styleOf(score.getByText('4.6', { includeHiddenElements: true }))).toMatchObject({
      fontSize: 40,
      fontFamily: 'Manrope_800ExtraBold',
      color: lightPalette.ink,
    });
    expect(score.getByText('20 reseñas', { includeHiddenElements: true })).toBeTruthy();
    const stars = score.getAllByTestId('icon-star', { includeHiddenElements: true }).map((s) => styleOf(s).color);
    expect(stars).toEqual([lightPalette.brand, lightPalette.brand, lightPalette.brand, lightPalette.brand, lightPalette.brand]);
    expect(screen.getByTestId('agency-rating-score').props.accessibilityLabel).toBe('Puntaje 4.6 de 5, 20 reseñas');
  });

  test('a la derecha una barra por puntaje, de 5 a 1, con su cantidad y su nombre accesible', async () => {
    await renderPage();

    const bars = screen.getAllByTestId(/^agency-rating-bar-\d$/);
    expect(bars.map((b) => b.props.testID)).toEqual([
      'agency-rating-bar-5',
      'agency-rating-bar-4',
      'agency-rating-bar-3',
      'agency-rating-bar-2',
      'agency-rating-bar-1',
    ]);
    expect(bars.map((b) => b.props.accessibilityLabel)).toEqual([
      '13 reseñas de 5 estrellas',
      '4 reseñas de 4 estrellas',
      '1 reseña de 3 estrellas',
      '0 reseñas de 2 estrellas',
      '2 reseñas de 1 estrella',
    ]);
    expect(within(bars[0]!).getByText('13', { includeHiddenElements: true })).toBeTruthy();
    expect(within(bars[0]!).getByText('5', { includeHiddenElements: true })).toBeTruthy();
  });

  test('pista `tonal` y relleno de la marca, del ancho de su parte del total', async () => {
    await renderPage();

    const track = screen.getByTestId('agency-rating-bar-5-track', { includeHiddenElements: true });
    expect(styleOf(track).backgroundColor).toBe(lightPalette.tonal);
    const fill = (stars: number) => styleOf(screen.getByTestId(`agency-rating-bar-${stars}-fill`, { includeHiddenElements: true }));
    expect(fill(5)).toMatchObject({ backgroundColor: lightPalette.brand, width: '65%' });
    expect(fill(1).width).toBe('10%');
    expect(fill(2).width).toBe('0%');
  });

  test('en oscuro, con la paleta oscura', async () => {
    await renderPage({ mode: 'dark' });

    expect(styleOf(screen.getByTestId('agency-rating-summary'))).toMatchObject({ backgroundColor: darkPalette.surface, borderColor: darkPalette.border });
    expect(styleOf(screen.getByTestId('agency-rating-bar-5-track', { includeHiddenElements: true })).backgroundColor).toBe(darkPalette.tonal);
  });
});

describe('las reseñas más recientes', () => {
  test('las 3 más recientes, cada una con el plan del que es', async () => {
    await renderPage();

    const items = section().getAllByTestId('review-item');
    expect(items).toHaveLength(3);
    expect(within(items[0]!).getByText('Laura V.')).toBeOnTheScreen();
    expect(within(items[0]!).getByRole('link', { name: 'Ver el plan Guatapé clásico' })).toBeOnTheScreen();
    expect(within(items[1]!).getByRole('link', { name: 'Ver el plan Malecón y lancha' })).toBeOnTheScreen();
    expect(section().queryByText('Sofía R.')).toBeNull();
  });

  test('la respuesta de la agencia va con el nombre de la agencia', async () => {
    await renderPage();

    expect(within(section().getAllByTestId('review-item')[1]!).getByText('Respuesta de Guatapé Destinos SAS')).toBeOnTheScreen();
  });

  test('tocar el plan de una reseña abre su ficha', async () => {
    await renderPage();

    await fireEvent.press(screen.getByRole('link', { name: 'Ver el plan Malecón y lancha' }));
    expect(fakeRouter.push).toHaveBeenCalledWith('/plan/p-2');
  });

  test('«Ver las 20 reseñas»: botón contorneado de 48, píldora, a todo el ancho', async () => {
    await renderPage();

    const button = screen.getByRole('button', { name: 'Ver las 20 reseñas' });
    expect(styleOf(button)).toMatchObject({
      minHeight: 48,
      borderRadius: 24,
      alignSelf: 'stretch',
      borderColor: lightPalette.outline,
      backgroundColor: lightPalette.surface,
    });
    await fireEvent.press(button);
    expect(fakeRouter.push).toHaveBeenCalledWith('/agencia/ag-guatape/resenas');
  });

  test('con una sola reseña: «Ver la reseña» y «1 reseña»', async () => {
    const one = new AgencySummary({ ...guatape, reviewsTotal: 1 });
    const reviews = new FakeReviews([], { byAgency: { 'ag-guatape': LATEST.slice(0, 1) } });
    await renderPage({ catalog: testCatalog(one), reviews });

    expect(screen.getByRole('header', { name: 'Reseñas verificadas (1)' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ver la reseña' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('agency-rating-score')).getByText('1 reseña', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('sin reseñas, cargando y error', () => {
  test('una agencia sin reseñas no tiene sección ni las pide', async () => {
    const fresh = new AgencySummary({ ...guatape, rating: null, reviewsTotal: 0 });
    const { reviews } = await renderPage({ catalog: testCatalog(fresh) });

    expect(screen.getByRole('header', { name: 'Planes publicados (2)' })).toBeOnTheScreen();
    expect(screen.queryByTestId('agency-reviews')).toBeNull();
    expect(screen.queryByText(/Reseñas verificadas/)).toBeNull();
    expect(reviews.agencyQueries).toEqual([]);
  });

  test('mientras llegan: el título y el marcador (oculto al lector); la página ya está entera', async () => {
    const reviews = testReviews();
    const gate = (reviews.gate = createGate());
    await renderPage({ reviews });

    expect(screen.getByRole('header', { name: 'Guatapé Destinos SAS' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Reseñas verificadas (20)' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('agency-reviews')).getAllByTestId('skeleton', { includeHiddenElements: true }).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('agency-rating-summary')).toBeNull();

    await act(async () => gate.resolve());
    await settleScreen();
    expect(within(screen.getByTestId('agency-reviews')).queryAllByTestId('skeleton', { includeHiddenElements: true })).toHaveLength(0);
    expect(screen.getByTestId('agency-rating-summary')).toBeOnTheScreen();
  });

  test('si fallan: un aviso corto con «Reintentar»; el resto de la página sigue', async () => {
    const reviews = testReviews();
    reviews.failure = new Error('sin red');
    await renderPage({ reviews });

    expect(section().getByText('No pudimos cargar las reseñas.')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Planes publicados (2)' })).toBeOnTheScreen();
    expect(screen.queryByText('No pudimos cargar la agencia')).toBeNull();
    expect(screen.queryByTestId('agency-rating-summary')).toBeNull();

    reviews.failure = null;
    await fireEvent.press(section().getByRole('button', { name: 'Reintentar' }));
    await settleScreen();
    expect(screen.queryByText('No pudimos cargar las reseñas.')).toBeNull();
    expect(section().getAllByTestId('review-item')).toHaveLength(3);
  });

  test('tirar para actualizar también vuelve a pedir las reseñas', async () => {
    const { reviews } = await renderPage();
    const refreshControl = screen.getByTestId('agency-scroll').props.refreshControl;
    await act(async () => refreshControl.props.onRefresh());
    await settleScreen();

    expect(reviews.agencyQueries).toHaveLength(2);
    expect(reviews.distributionQueries).toHaveLength(2);
  });
});
