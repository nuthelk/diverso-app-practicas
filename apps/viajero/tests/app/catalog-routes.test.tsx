import { type Href, router } from 'expo-router';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';

import { AgencySummary, ExperienceCategory, Plan, PlanStatus } from '@/core';
import { clearCompared, compareSelection } from '@/features/catalog/compare-selection';
import { setPlansToCompare, forgetPlansToCompare } from '@/features/catalog/plans-to-compare';
import { AppRoutes } from '@/router';

import { startApp, settle, visibleScreen } from '../support/app';
import { FakeAuth } from '../support/fake-auth';
import { FakeCatalogRepository, FakeReviews, testPlanDate } from '../support/fake-catalog-repository';
import { testDependencies } from '../support/test-dependencies';

/**
 * Las pantallas del catálogo abiertas por URL (recarga en web o deep link, gotcha 5): cada id de
 * la ruta llega a su repositorio. Incluye el grupo `/comparar?ids=…` de
 * `router/rutas_con_ids_test.dart`.
 */

const plan = (id: string) =>
  new Plan({
    id,
    agencyId: 'a1',
    title: `Plan ${id}`,
    destination: 'Guatapé',
    category: ExperienceCategory.adventure,
    priceCop: 150000,
    status: PlanStatus.published,
  });

function testCatalog() {
  return new FakeCatalogRepository({
    details: Object.fromEntries(['p1', 'p2', 'p3', 'p4'].map((id) => [id, plan(id)])),
    publicAgencies: [new AgencySummary({ id: 'a1', name: 'Rutas de Antioquia', city: 'Medellín' })],
  });
}

async function openApp(url: string, catalog = testCatalog()) {
  const r = await startApp(url, testDependencies({ catalog, reviews: new FakeReviews() as never }));
  return { r, catalog };
}

beforeEach(() => {
  forgetPlansToCompare();
  clearCompared();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('cada id de la URL llega a su repositorio', () => {
  test('/agencia/:id pide esa agencia', async () => {
    const { catalog } = await openApp(AppRoutes.agency('a1'));
    expect(visibleScreen('AgencyView')).toBeOnTheScreen();
    expect(catalog.requestedAgencyIds).toEqual(['a1']);
  });

  test('/plan/:id pide ese plan', async () => {
    const { catalog } = await openApp(AppRoutes.plan('p1'));
    expect(visibleScreen('PlanDetailView')).toBeOnTheScreen();
    expect(catalog.requestedPlanIds).toEqual(['p1']);
  });
});

describe('listas de planes (T8)', () => {
  /** Un plan reservable con reseñas: entra en «Lo más reservado» con el reloj de hoy. */
  const reviewed = (id: string, agencyId = 'a1') =>
    new Plan({
      id,
      agencyId,
      title: `Plan ${id}`,
      destination: 'Guatapé',
      category: ExperienceCategory.adventure,
      priceCop: 150000,
      status: PlanStatus.published,
      averageRating: 4.6,
      reviewsCount: 4,
      dates: [testPlanDate(`${id}-d`, { days: 3 })],
    });

  test('/agencia/:id/planes pide esa agencia y lista sus planes', async () => {
    const catalog = new FakeCatalogRepository({
      publicAgencies: [new AgencySummary({ id: 'a1', name: 'Rutas de Antioquia', city: 'Medellín' })],
      plansByAgency: { a1: [reviewed('p1'), reviewed('p2')] },
    });
    const { r } = await openApp(AppRoutes.agencyPlans('a1'), catalog);

    expect(r.getPathname()).toBe('/agencia/a1/planes');
    expect(visibleScreen('PlanListView')).toBeOnTheScreen();
    expect(catalog.requestedAgencyIds).toEqual(['a1']);
    expect(screen.getByText('Rutas de Antioquia')).toBeOnTheScreen();
    expect(screen.getByTestId('plan-list-card-p1')).toBeOnTheScreen();
    expect(screen.getByTestId('plan-list-card-p2')).toBeOnTheScreen();
  });

  test('/agencia/:id sigue siendo la página de la agencia (misma URL tras pasar a `[id]/index`)', async () => {
    const { r } = await openApp(AppRoutes.agency('a1'));
    expect(r.getPathname()).toBe('/agencia/a1');
    expect(visibleScreen('AgencyView')).toBeOnTheScreen();
    expect(visibleScreen('PlanListView')).toBeNull();
  });

  test.each([
    ['fin-de-semana', 'Para este fin de semana'],
    ['mas-reservados', 'Lo más reservado'],
    ['pocas-horas', 'En pocas horas'],
    ['mejor-calificados', 'Mejor calificados'],
  ])('/planes/%s monta la lista de «%s»', async (slug, title) => {
    const { catalog } = await openApp(`/planes/${slug}`);

    expect(visibleScreen('PlanListView')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    expect(catalog.searches).toHaveLength(1);
  });

  test('/planes/x (no es una sección) es una 404 y no consulta nada', async () => {
    const { catalog } = await openApp('/planes/x');

    expect(screen.getByText('No encontramos esta página')).toBeOnTheScreen();
    expect(screen.getByText('/planes/x')).toBeOnTheScreen();
    expect(visibleScreen('PlanListView')).toBeNull();
    expect(catalog.searches).toEqual([]);
  });

  test('sin sesión, las listas también llevan al login (el guard las cubre como al resto)', async () => {
    const r = await startApp(AppRoutes.planSection('mostBooked'), testDependencies({ auth: new FakeAuth({ userId: null }) }));
    expect(r.getPathname()).toBe('/login');
    expect(visibleScreen('PlanListView')).toBeNull();
  });

  test('«Ver todos» de Explorar abre la lista de la sección y «Volver» regresa a Explorar', async () => {
    const catalog = new FakeCatalogRepository({ plans: [reviewed('p1'), reviewed('p2')] });
    const { r } = await openApp(AppRoutes.explore, catalog);
    expect(visibleScreen('CatalogView')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver todos: Lo más reservado' }));
    await settle();

    expect(r.getPathname()).toBe('/planes/mas-reservados');
    expect(visibleScreen('PlanListView')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Lo más reservado' })).toBeOnTheScreen();
    expect(screen.getByTestId('plan-list-card-p1')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    await settle();

    expect(r.getPathname()).toBe('/');
    expect(visibleScreen('CatalogView')).toBeOnTheScreen();
    expect(visibleScreen('PlanListView')).toBeNull();
  });
});

describe('/comparar?ids=…', () => {
  test('tras una recarga (solo la URL, sin extra) muestra los planes', async () => {
    const { catalog } = await openApp('/comparar?ids=p1,p2');

    expect(catalog.requestedPlanIds).toEqual(['p1', 'p2']);
    expect(screen.getByText('Elige con toda la información')).toBeOnTheScreen();
    expect(screen.getByText('Plan p1')).toBeOnTheScreen();
    expect(screen.getByText('Plan p2')).toBeOnTheScreen();
    expect(screen.queryByText('Nada para comparar')).toBeNull();
  });

  test('respeta el orden de los ids, ignora repetidos y compara como mucho tres', async () => {
    const { catalog } = await openApp('/comparar?ids=p2,p1,p2,p3,p4');
    expect(catalog.requestedPlanIds).toEqual(['p2', 'p1', 'p3']);
  });

  test('sin ids no hay nada que comparar (y no consulta nada)', async () => {
    const { catalog } = await openApp('/comparar');
    expect(screen.getByText('Nada para comparar')).toBeOnTheScreen();
    expect(catalog.requestedPlanIds).toEqual([]);
  });

  test('si la carga falla avisa y «Reintentar» vuelve a cargar', async () => {
    const catalog = testCatalog();
    catalog.failure = new Error('sin red');
    await openApp('/comparar?ids=p1,p2', catalog);
    expect(screen.getByText('No pudimos cargar la comparación')).toBeOnTheScreen();
    expect(screen.queryByText('Elige con toda la información')).toBeNull();

    catalog.failure = null;
    await fireEvent.press(screen.getByText('Reintentar'));
    await settle();

    expect(screen.getByText('Plan p1')).toBeOnTheScreen();
    expect(screen.getByText('Plan p2')).toBeOnTheScreen();
  });

  test('desde el catálogo, el `extra` evita volver a pedir los planes', async () => {
    const { r, catalog } = await openApp(AppRoutes.legal('privacidad'));

    setPlansToCompare([plan('p1'), plan('p2')]);
    await act(async () => router.push(AppRoutes.comparePlans(['p1', 'p2']) as Href));
    await settle();

    expect(screen.getByText('Elige con toda la información')).toBeOnTheScreen();
    expect(catalog.requestedPlanIds).toEqual([]);
    expect(r.getPathname()).toBe('/comparar');
  });
});

describe('selección para comparar (T11)', () => {
  /** Reservable y con reseñas: entra en «Lo más reservado», que es una tarjeta ancha con comparar. */
  const reviewed = (id: string, priceCop = 150000) =>
    new Plan({
      id,
      agencyId: 'a1',
      title: `Plan ${id}`,
      destination: 'Guatapé',
      category: ExperienceCategory.adventure,
      priceCop,
      status: PlanStatus.published,
      averageRating: 4.6,
      reviewsCount: 4,
      dates: [testPlanDate(`${id}-d`, { days: 3 })],
    });

  test('la dueña es la sesión: al salir se vacía (aunque Explorar ya no la vacíe al desmontarse)', async () => {
    const auth = new FakeAuth();
    const catalog = new FakeCatalogRepository({ plans: [reviewed('p1'), reviewed('p2')] });
    const r = await startApp(AppRoutes.explore, testDependencies({ auth, catalog, reviews: new FakeReviews() as never }));

    await fireEvent.press(screen.getAllByRole('button', { name: /^Agregar a comparar: / })[0]!);
    expect(compareSelection().map((p) => p.id)).toEqual(['p1']);

    await act(async () => auth.changeSession(null));
    await settle();

    expect(r.getPathname()).toBe('/login');
    expect(compareSelection()).toEqual([]);
  });

  test('se arma entre Explorar, una lista y la ficha y llega al comparador; ir y volver no la pierde ni la mezcla', async () => {
    const plans = [reviewed('p1', 180000), reviewed('p2', 150000), reviewed('p3', 160000)];
    const catalog = new FakeCatalogRepository({ plans, details: Object.fromEntries(plans.map((p) => [p.id, p])) });
    const r = await startApp(AppRoutes.explore, testDependencies({ catalog, reviews: new FakeReviews() as never }));
    const on = (name: string) => within(visibleScreen(name)!);
    const back = async (name: string) => {
      await fireEvent.press(on(name).getAllByRole('button', { name: 'Volver' })[0]!);
      await settle();
    };

    // Explorar: «p1» desde la tarjeta ancha de «Lo más reservado».
    await fireEvent.press(on('CatalogView').getAllByRole('button', { name: /^Agregar a comparar: / })[0]!);
    await fireEvent.press(on('CatalogView').getByRole('button', { name: 'Ver todos: Lo más reservado' }));
    await settle();

    // La lista de la sección ya lo trae elegido y suma «p2».
    expect(r.getPathname()).toBe('/planes/mas-reservados');
    const listItem = (id: string) => within(on('PlanListView').getByTestId(`plan-list-item-${id}`));
    expect(listItem('p1').getByRole('button', { name: /^Quitar de comparar: / })).toBeOnTheScreen();
    await fireEvent.press(listItem('p2').getByRole('button', { name: /^Agregar a comparar: / }));
    await settle();
    expect(on('PlanListView').getByText('2 de 3 planes')).toBeOnTheScreen();

    // La ficha de «p3» (abierta desde la lista) suma el tercero con su botón de vidrio.
    await fireEvent.press(on('PlanListView').getByRole('button', { name: /^Plan p3, / }));
    await settle();
    expect(r.getPathname()).toBe('/plan/p3');
    await fireEvent.press(on('PlanDetailView').getByRole('button', { name: /^Agregar a comparar: / }));
    await back('PlanDetailView');

    // De vuelta en la lista: los tres, en el orden en que se eligieron, y de ahí al comparador.
    expect(r.getPathname()).toBe('/planes/mas-reservados');
    expect(on('PlanListView').getByText('3 de 3 planes')).toBeOnTheScreen();
    await fireEvent.press(on('PlanListView').getByRole('button', { name: 'Comparar (3)' }));
    await settle();

    expect(r.getPathname()).toBe('/comparar');
    expect(r.getSearchParams()).toMatchObject({ ids: 'p1,p2,p3' });
    // Los planes viajan en memoria: el comparador no los vuelve a pedir (solo la ficha pidió «p3»).
    expect(catalog.requestedPlanIds).toEqual(['p3']);
    for (const id of ['p1', 'p2', 'p3']) expect(on('ComparatorView').getByText(`Plan ${id}`)).toBeOnTheScreen();

    // Volver: la lista y Explorar siguen con la misma selección.
    await back('ComparatorView');
    expect(r.getPathname()).toBe('/planes/mas-reservados');
    expect(on('PlanListView').getByText('3 de 3 planes')).toBeOnTheScreen();
    await back('PlanListView');
    expect(r.getPathname()).toBe('/');
    expect(on('CatalogView').getByText('3 de 3 planes')).toBeOnTheScreen();
    expect(compareSelection().map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
  });
});
