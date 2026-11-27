import { fireEvent, screen } from '@testing-library/react-native';

import { useRouter } from 'expo-router';

import { ExperienceCategory, LABEL_EXPERIENCE_CATEGORY, Plan, PlanDate, PlanStatus } from '@/core';
import { CatalogView } from '@/features/catalog/views/CatalogView';

import { FakeCatalogRepository } from '../../../support/fake-catalog-repository';
import { testDependencies } from '../../../support/test-dependencies';
import { resetFakeRouter } from '../../../support/fake-expo-router';
import { setWindowSize, renderScreen, restoreWindowSize } from '../../../support/render-screen';

// useRouter espiado: cada PlanCard lo llama al pintarse, así se cuenta cuántas se vuelven a pintar.
jest.mock('expo-router', () => {
  const fake = jest.requireActual('../../../support/fake-expo-router');
  return { ...fake, useRouter: jest.fn(fake.useRouter) };
});

/**
 * Buscador del catálogo: lo que el viajero escribe llega a `CatalogRepository.search` en
 * `CatalogFilters.text`, y solo al enviar o al borrar (gotcha 12). Sin red: el catálogo es un
 * doble que registra los filtros. Port 1:1 de `buscador_test.dart`.
 */

async function renderCatalog() {
  await setWindowSize(600, 1000);
  const catalog = new FakeCatalogRepository();
  await renderScreen(<CatalogView />, { dependencies: testDependencies({ catalog }) });
  return catalog;
}

const searchField = () => screen.getByLabelText('Buscar planes');

async function typeAndSearch(text: string) {
  await fireEvent.changeText(searchField(), text);
  await fireEvent(searchField(), 'submitEditing');
}

beforeEach(resetFakeRouter);
afterEach(restoreWindowSize);

test('al abrir se carga el catálogo sin texto', async () => {
  const catalog = await renderCatalog();

  expect(catalog.searches).toHaveLength(1);
  expect(catalog.searches[0]!.text).toBe('');
});

test('escribir y enviar busca con el texto escrito', async () => {
  const catalog = await renderCatalog();

  await typeAndSearch('guatape');

  expect(catalog.searches).toHaveLength(2);
  expect(catalog.searches.at(-1)!.text).toBe('guatape');
});

test('el texto se envía tal cual, con tildes y comas', async () => {
  const catalog = await renderCatalog();

  await typeAndSearch('Café, (Jardín)');

  expect(catalog.searches.at(-1)!.text).toBe('Café, (Jardín)');
});

test('escribir sin enviar no dispara otra búsqueda', async () => {
  const catalog = await renderCatalog();

  await fireEvent.changeText(searchField(), 'guatape');

  expect(catalog.searches).toHaveLength(1);
});

test('el botón de borrar aparece al escribir y busca sin texto', async () => {
  const catalog = await renderCatalog();
  expect(screen.queryByRole('button', { name: 'Borrar búsqueda' })).toBeNull();

  await typeAndSearch('guatape');
  expect(screen.getByRole('button', { name: 'Borrar búsqueda' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Borrar búsqueda' }));

  expect(catalog.searches.at(-1)!.text).toBe('');
  expect(searchField().props.value).toBe('');
  expect(screen.queryByRole('button', { name: 'Borrar búsqueda' })).toBeNull();
});

test('otro filtro conserva el texto buscado', async () => {
  const catalog = await renderCatalog();
  await typeAndSearch('guatape');

  await fireEvent.press(screen.getByText(LABEL_EXPERIENCE_CATEGORY[ExperienceCategory.adventure]));

  expect(catalog.searches.at(-1)!.text).toBe('guatape');
  expect(catalog.searches.at(-1)!.category).toBe(ExperienceCategory.adventure);
});

describe('escribir no vuelve a pintar las tarjetas (trabajo por tecla acotado)', () => {
  // En un emulador lento, re-pintar todo el catálogo por tecla desincronizaba el campo controlado
  // («cafe» quedaba «ccafe»). Las tarjetas son `memo` y las listas de Explorar también (con props
  // estables del view model): una tecla solo vuelve a pintar la vista. Cada tarjeta llama a
  // `useRouter` (por `useOpenPlan`): así se cuenta cuántas se vuelven a pintar.
  const plan = (i: number, dates: PlanDate[] = []) =>
    new Plan({ id: `p${i}`, agencyId: 'ag', title: `Plan ${i}`, destination: 'Guatapé', category: ExperienceCategory.culture, priceCop: 100000, status: PlanStatus.published, photos: [], averageRating: 4, reviewsCount: 1, dates });

  async function typeFourKeys(plans: Plan[], cards: RegExp, count: number) {
    await setWindowSize(600, 1000);
    const catalog = new FakeCatalogRepository({ plans });
    await renderScreen(<CatalogView />, { dependencies: testDependencies({ catalog }) });
    expect(screen.getAllByTestId(cards)).toHaveLength(count);
    const routerCalls = jest.mocked(useRouter);
    routerCalls.mockClear();

    for (const text of ['c', 'ca', 'caf', 'cafe']) await fireEvent.changeText(searchField(), text);

    expect(searchField().props.value).toBe('cafe');
    // Solo la vista (1 llamada por tecla); antes, además, cada tarjeta en cada tecla.
    expect(routerCalls.mock.calls.length).toBeLessThanOrEqual(4);
  }

  test('en la lista (planes sin salidas reservables: sin secciones)', async () => {
    await typeFourKeys([1, 2, 3, 4, 5].map((i) => plan(i)), /^plan-list-card-p\d+$/, 5);
  });

  test('en los carriles de las secciones', async () => {
    const inAWeek = new Date();
    inAWeek.setDate(inAWeek.getDate() + 7);
    const day = new Date(inAWeek.getFullYear(), inAWeek.getMonth(), inAWeek.getDate());
    const withDate = (i: number) => plan(i, [new PlanDate({ id: `d${i}`, planId: `p${i}`, date: day, totalSpots: 10, availableSpots: 5 })]);
    // «Lo más reservado» (todas tienen 1 reseña): 5 tarjetas anchas en su carril.
    await typeFourKeys([1, 2, 3, 4, 5].map(withDate), /^plan-wide-card-p\d+$/, 5);
  });
});
