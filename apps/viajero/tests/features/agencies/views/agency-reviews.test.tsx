import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { AgencySummary, ReviewReply, utcDate, type PublicReview } from '@/core';
import { AgencyReviewsView } from '@/features/agencies/views/AgencyReviewsView';
import { lightPalette } from '@/ui/theme';

import { FakeCatalogRepository, FakeReviews, testPlan, testReview } from '../../../support/fake-catalog-repository';
import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { createGate } from '../../../support/gate';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { settleScreen } from '../../bookings/support';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * Todas las reseñas de una agencia (`/agencia/:id/resenas`): cabecera con «Volver», «Reseñas» y el
 * nombre de la agencia; el puntaje con el total; los filtros por plan; la lista (cada reseña con su
 * plan, salvo con un plan elegido) y «Cargar más reseñas»; vacío, error y tirar para actualizar.
 */

const agency = new AgencySummary({ id: 'ag-1', name: 'Guatapé Destinos SAS', city: 'Guatapé', rating: 4.6, reviewsTotal: 25 });
const PLANS = [
  testPlan({ id: 'p-3', title: 'El Peñol de noche', reviewsCount: 0 }),
  testPlan({ id: 'p-2', title: 'Malecón y lancha', reviewsCount: 3 }),
  testPlan({ id: 'p-1', title: 'Guatapé clásico', reviewsCount: 22 }),
];
const titleOf = (planId: string) => PLANS.find((p) => p.id === planId)!.title;
/** 25 reseñas, más recientes primero; las r-08, r-16 y r-24 son de p-2. */
const ALL: PublicReview[] = Array.from({ length: 25 }, (_, i) => {
  const n = String(i + 1).padStart(2, '0');
  const planId = (i + 1) % 8 === 0 ? 'p-2' : 'p-1';
  return testReview({ id: `r-${n}`, planId, planTitle: titleOf(planId), authorName: `Autor ${n}` });
});

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const list = () => within(screen.getByTestId('agency-reviews-list'));

function testCatalog() {
  return new FakeCatalogRepository({ publicAgencies: [agency], plansByAgency: { 'ag-1': PLANS } });
}

async function renderReviews({ catalog = testCatalog(), reviews = new FakeReviews([], { byAgency: { 'ag-1': ALL } }), agencyId = 'ag-1' } = {}) {
  await renderScreen(<AgencyReviewsView agencyId={agencyId} />, { dependencies: testDependencies({ catalog, reviews: reviews as never }) });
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
  jest.restoreAllMocks();
});

describe('cabecera y resumen', () => {
  test('«Volver», el título «Reseñas» y el nombre de la agencia debajo', async () => {
    await renderReviews();

    expect(screen.getByTestId('screen-AgencyReviewsView')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Reseñas' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('agency-reviews-header')).getByText('Guatapé Destinos SAS')).toBeOnTheScreen();
  });

  test('«Volver» sin historial lleva a la página de la agencia', async () => {
    await renderReviews();
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace).toHaveBeenCalledWith('/agencia/ag-1');
  });

  test('la estrella, el puntaje y «25 reseñas verificadas», como un solo grupo', async () => {
    await renderReviews();

    const summary = screen.getByTestId('agency-reviews-summary');
    expect(summary.props.accessibilityLabel).toBe('Puntaje 4.6 de 5, 25 reseñas verificadas');
    expect(within(summary).getByText('4.6', { includeHiddenElements: true })).toBeTruthy();
    expect(within(summary).getByText('25 reseñas verificadas', { includeHiddenElements: true })).toBeTruthy();
    expect(within(summary).getByTestId('icon-star', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('filtros por plan', () => {
  test('«Todas 25» elegido y un chip por plan con reseñas («Guatapé clásico 22», «Malecón y lancha 3»)', async () => {
    await renderReviews();

    const chips = within(screen.getByTestId('agency-reviews-filters')).getAllByRole('button');
    expect(chips.map((c) => c.props.accessibilityLabel)).toEqual(['Todas, 25 reseñas', 'Guatapé clásico, 22 reseñas', 'Malecón y lancha, 3 reseñas']);
    expect(within(chips[0]!).getByText('Todas 25')).toBeOnTheScreen();
    expect(within(chips[2]!).getByText('Malecón y lancha 3')).toBeOnTheScreen();
    expect(chips.map((c) => c.props.accessibilityState?.selected)).toEqual([true, false, false]);
    expect(screen.queryByText(/El Peñol de noche/)).toBeNull();
  });

  test('el elegido se invierte (fondo y borde `ink`, texto `surface`), como los chips; los demás `surface` con su borde', async () => {
    await renderReviews();

    const [all, classic] = within(screen.getByTestId('agency-reviews-filters')).getAllByRole('button');
    expect(styleOf(all!)).toMatchObject({ backgroundColor: lightPalette.ink, borderColor: lightPalette.ink, borderWidth: 1 });
    expect(styleOf(within(all!).getByText(/^Todas/, { includeHiddenElements: true })).color).toBe(lightPalette.surface);
    expect(styleOf(classic!)).toMatchObject({ backgroundColor: lightPalette.surface, borderColor: lightPalette.borderStrong });
  });

  test('elegir un plan lista solo sus reseñas, sin el enlace al plan, y marca el chip', async () => {
    const { reviews } = await renderReviews();
    await fireEvent.press(screen.getByRole('button', { name: 'Malecón y lancha, 3 reseñas' }));
    await settleScreen();

    expect(reviews.agencyQueries.at(-1)).toEqual({ agencyId: 'ag-1', planId: 'p-2', limit: 20, offset: 0 });
    expect(list().getAllByTestId('review-item')).toHaveLength(3);
    expect(list().queryAllByTestId('review-plan-link')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Malecón y lancha, 3 reseñas' }).props.accessibilityState?.selected).toBe(true);
    expect(screen.getByRole('button', { name: 'Todas, 25 reseñas' }).props.accessibilityState?.selected).toBe(false);
    expect(screen.queryByRole('button', { name: 'Cargar más reseñas' })).toBeNull();
  });

  test('un plan sin reseñas que mostrar: el vacío', async () => {
    const reviews = new FakeReviews([], { byAgency: { 'ag-1': ALL.filter((r) => r.planId === 'p-1') } });
    await renderReviews({ reviews });
    await fireEvent.press(screen.getByRole('button', { name: 'Malecón y lancha, 3 reseñas' }));
    await settleScreen();

    expect(screen.getByRole('header', { name: 'Sin reseñas' })).toBeOnTheScreen();
    expect(screen.getByText('Este plan todavía no tiene reseñas publicadas.')).toBeOnTheScreen();
    expect(screen.queryAllByTestId('review-item')).toHaveLength(0);
  });
});

describe('lista', () => {
  test('las primeras 20, cada una con el plan del que es; tocarlo abre su ficha', async () => {
    await renderReviews();

    const items = list().getAllByTestId('review-item');
    expect(items).toHaveLength(20);
    expect(within(items[0]!).getByText('Autor 01')).toBeOnTheScreen();
    expect(within(items[7]!).getByRole('link', { name: 'Ver el plan Malecón y lancha' })).toBeOnTheScreen();

    await fireEvent.press(within(items[7]!).getByRole('link', { name: 'Ver el plan Malecón y lancha' }));
    expect(fakeRouter.push).toHaveBeenCalledWith('/plan/p-2');
  });

  test('«Cargar más reseñas» trae la página siguiente y la agrega; sin más, desaparece', async () => {
    const { reviews } = await renderReviews();

    await fireEvent.press(screen.getByRole('button', { name: 'Cargar más reseñas' }));
    await settleScreen();

    expect(reviews.agencyQueries.at(-1)).toEqual({ agencyId: 'ag-1', planId: null, limit: 20, offset: 20 });
    expect(list().getAllByTestId('review-item')).toHaveLength(25);
    expect(screen.queryByRole('button', { name: 'Cargar más reseñas' })).toBeNull();
  });

  test('si «Cargar más» falla: un aviso y el botón para volver a intentar; las que había se quedan', async () => {
    const { reviews } = await renderReviews();
    reviews.failure = new Error('sin red');
    await fireEvent.press(screen.getByRole('button', { name: 'Cargar más reseñas' }));
    await settleScreen();

    expect(screen.getByText('No pudimos cargar más reseñas.')).toBeOnTheScreen();
    expect(list().getAllByTestId('review-item')).toHaveLength(20);
    reviews.failure = null;
    await fireEvent.press(screen.getByRole('button', { name: 'Cargar más reseñas' }));
    await settleScreen();
    expect(list().getAllByTestId('review-item')).toHaveLength(25);
    expect(screen.queryByText('No pudimos cargar más reseñas.')).toBeNull();
  });

  test('la respuesta de la agencia va como siempre, con el nombre de la agencia', async () => {
    const answered = testReview({
      id: 'r-x',
      planId: 'p-1',
      planTitle: 'Guatapé clásico',
      reply: new ReviewReply({ text: 'Gracias por venir.', createdAt: utcDate(2026, 11, 20, 15) }),
    });
    await renderReviews({ reviews: new FakeReviews([], { byAgency: { 'ag-1': [answered] } }) });

    const reply = within(list().getByTestId('review-reply'));
    expect(reply.getByText('Respuesta de Guatapé Destinos SAS')).toBeOnTheScreen();
    expect(reply.getByText('Gracias por venir.')).toBeOnTheScreen();
  });

  test('tirar para actualizar vuelve a pedir la agencia y la primera página', async () => {
    const { catalog, reviews } = await renderReviews();
    const refreshControl = screen.getByTestId('agency-reviews-scroll').props.refreshControl;
    await act(async () => refreshControl.props.onRefresh());
    await settleScreen();

    expect(catalog.requestedAgencyIds).toEqual(['ag-1', 'ag-1']);
    expect(reviews.agencyQueries.map((q) => q.offset)).toEqual([0, 0]);
  });
});

describe('carga, error y no encontrada', () => {
  test('cargando: el marcador (oculto al lector) con «Volver» y el título', async () => {
    const catalog = testCatalog();
    catalog.gate = createGate();
    await renderReviews({ catalog });

    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Reseñas' })).toBeOnTheScreen();
    expect(screen.getAllByTestId('skeleton', { includeHiddenElements: true }).length).toBeGreaterThan(0);
    expect(screen.queryAllByTestId('skeleton')).toHaveLength(0);
  });

  test('error: «No pudimos cargar las reseñas» y «Reintentar» vuelve a cargar', async () => {
    const catalog = testCatalog();
    catalog.failure = new Error('sin red');
    await renderReviews({ catalog });

    expect(screen.getByRole('header', { name: 'No pudimos cargar las reseñas' })).toBeOnTheScreen();
    catalog.failure = null;
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    await settleScreen();
    expect(list().getAllByTestId('review-item')).toHaveLength(20);
  });

  test('si solo fallan las reseñas: la cabecera y los filtros quedan, y el error con «Reintentar» va en la lista', async () => {
    const reviews = new FakeReviews([], { byAgency: { 'ag-1': ALL } });
    reviews.failure = new Error('sin red');
    await renderReviews({ reviews });

    expect(screen.getByTestId('agency-reviews-summary')).toBeOnTheScreen();
    expect(screen.getByTestId('agency-reviews-filters')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'No pudimos cargar las reseñas' })).toBeOnTheScreen();
    reviews.failure = null;
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    await settleScreen();
    expect(list().getAllByTestId('review-item')).toHaveLength(20);
  });

  test('no encontrada: «Agencia no disponible»', async () => {
    await renderReviews({ agencyId: 'nope' });
    expect(screen.getByRole('header', { name: 'Agencia no disponible' })).toBeOnTheScreen();
  });

  test('una agencia sin reseñas: el vacío (sin filtros que elegir)', async () => {
    const fresh = new AgencySummary({ ...agency, rating: null, reviewsTotal: 0 });
    const catalog = new FakeCatalogRepository({ publicAgencies: [fresh], plansByAgency: { 'ag-1': [PLANS[0]!] } });
    await renderReviews({ catalog, reviews: new FakeReviews() });

    expect(screen.getByRole('header', { name: 'Sin reseñas' })).toBeOnTheScreen();
    expect(screen.getByText('Esta agencia todavía no tiene reseñas publicadas.')).toBeOnTheScreen();
    expect(screen.queryByTestId('agency-reviews-filters')).toBeNull();
  });
});
