import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { AgencySummary, ExperienceCategory, localDate, Plan, PlanDate, PlanStatus, utcDate, type PlanData } from '@/core';
import { clearCompared, compareSelection, toggleCompared } from '@/features/catalog/model/compare-selection';
import { forgetPlansToCompare, plansToCompare } from '@/features/catalog/navigation/plans-to-compare';
import { PlanListView } from '@/features/catalog/views/PlanListView';
import type { PlanListScope } from '@/features/catalog/view-models/usePlanListViewModel';
import { darkPalette } from '@/ui/theme';

import { FakeCatalogRepository } from '../../../support/fake-catalog-repository';
import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { createGate } from '../../../support/gate';
import { advanceTime } from '../../../support/reanimated';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * Lista genérica de planes (`FinalPlanesAgencia`, T8): «Volver» + título y subtítulo, buscador
 * «Buscar en sus planes…» que filtra al escribir, «Filtros», chips de las categorías presentes,
 * cantidad y orden cíclico, y las tarjetas de lista escalonadas; vacío «Sin resultados». La lista
 * de una sección usa el mismo esqueleto con el título y el subtítulo de la sección. Sin red y con el
 * reloj del jueves 26 de noviembre de 2026, 12:00 en Bogotá.
 */

const THURSDAY = utcDate(2026, 11, 26, 17);

let seq = 0;
const departure = (day: number, spots = 12) => {
  seq++;
  return new PlanDate({ id: `d${seq}`, planId: 'p', date: localDate(2026, 11, day), totalSpots: 30, availableSpots: spots });
};

const plan = (id: string, title: string, overrides: Partial<PlanData> = {}) =>
  new Plan({
    id,
    agencyId: 'ag',
    title,
    destination: 'Guatapé',
    category: ExperienceCategory.relax,
    priceCop: 100000,
    status: PlanStatus.published,
    departureMinutes: 7 * 60,
    durationText: '1 día',
    durationHours: 12,
    photos: [`https://fotos.test/${id}.jpg`],
    dates: [departure(29)],
    ...overrides,
  });

const PLANS = [
  plan('finde', 'Fin de semana en Guatapé — 2 días', {
    durationText: '2 días / 1 noche',
    durationHours: 36,
    includesLodging: true,
    priceCop: 475000,
    averageRating: 4.5,
    reviewsCount: 6,
    dates: [departure(29, 22)],
  }),
  plan('parapente', 'Guatapé Premium con vuelo panorámico', {
    category: ExperienceCategory.adventure,
    priceCop: 389000,
    averageRating: 5,
    reviewsCount: 5,
    dates: [departure(29, 15)],
  }),
  plan('penol', 'El Peñol y malecón — medio día', {
    durationText: 'Medio día',
    durationHours: 5,
    priceCop: 119000,
    averageRating: 4.33,
    reviewsCount: 3,
    destination: 'El Peñol',
    dates: [departure(29, 19)],
  }),
];

const AGENCY: PlanListScope = { kind: 'agency', agencyId: 'ag' };
const WEEKEND: PlanListScope = { kind: 'section', section: 'weekend' };

function testCatalog(plans = PLANS) {
  return new FakeCatalogRepository({
    plans,
    publicAgencies: [new AgencySummary({ id: 'ag', name: 'Guatapé Destinos SAS', city: 'Guatapé' })],
    plansByAgency: { ag: plans },
  });
}

async function renderList(scope: PlanListScope = AGENCY, { catalog = testCatalog(), mode = 'light' as 'light' | 'dark' } = {}) {
  await setWindowSize(390, 844);
  await renderScreen(<PlanListView scope={scope} />, { dependencies: testDependencies({ catalog }), mode });
  return catalog;
}

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const cardIds = () => screen.queryAllByTestId(/^plan-list-card-[a-z]+$/).map((c) => String(c.props.testID).replace('plan-list-card-', ''));
const chip = (label: string) => within(screen.getByTestId('category-chips')).getByRole('button', { name: label });
const searchField = () => screen.getByLabelText('Buscar en los planes de la agencia');

beforeEach(() => {
  // La selección para comparar es de la sesión: cada prueba arranca sin nada elegido.
  clearCompared();
  forgetPlansToCompare();
  jest.useFakeTimers({ now: THURSDAY });
  resetFakeRouter();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(async () => {
  await restoreWindowSize();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('planes de una agencia', () => {
  test('cabecera: «Planes publicados» como encabezado y el nombre de la agencia debajo', async () => {
    const catalog = await renderList();

    expect(catalog.requestedAgencyIds).toEqual(['ag']);
    expect(screen.getByRole('header', { name: 'Planes publicados' })).toBeOnTheScreen();
    expect(screen.getByText('Guatapé Destinos SAS')).toBeOnTheScreen();
  });

  test('buscador «Buscar en sus planes…» (50) y «Filtros» (50)', async () => {
    await renderList();

    expect(searchField().props.placeholder).toBe('Buscar en sus planes…');
    expect(styleOf(screen.getByRole('button', { name: 'Filtros' }))).toMatchObject({ width: 50, height: 50 });
  });

  test('chips: «Todos» y solo las categorías presentes (38 de alto); «Todos» elegido', async () => {
    await renderList();

    const labels = within(screen.getByTestId('category-chips'))
      .getAllByRole('button')
      .map((b) => b.props.accessibilityLabel);
    expect(labels).toEqual(['Todos', 'Aventura', 'Relax']);
    expect(chip('Todos').props.accessibilityState).toMatchObject({ selected: true });
    expect(styleOf(chip('Relax')).height).toBe(38);
    // 8 entre chips en la lista (12 en Explorar).
    expect(StyleSheet.flatten(screen.getByTestId('category-chips').props.contentContainerStyle)).toMatchObject({ gap: 8 });
  });

  test('cantidad, orden y las tarjetas por calificación, con la duración sola (variante de agencia)', async () => {
    await renderList();

    expect(screen.getByText('3 planes')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Orden: Mejor calificados' })).toBeOnTheScreen();
    expect(cardIds()).toEqual(['parapente', 'finde', 'penol']);
    expect(within(screen.getByTestId('plan-list-card-finde')).getByText('2 días / 1 noche')).toBeOnTheScreen();
    expect(screen.queryByText(/^Guatapé, /)).toBeNull();
  });

  test('escribir filtra al momento (sin tildes) y la cantidad lo sigue', async () => {
    await renderList();

    await fireEvent.changeText(searchField(), 'penol');

    expect(cardIds()).toEqual(['penol']);
    expect(screen.getByText('1 plan')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Borrar búsqueda' }));
    expect(cardIds()).toHaveLength(3);
  });

  test('tocar un chip deja esa categoría y lo marca', async () => {
    await renderList();

    await fireEvent.press(chip('Relax'));

    expect(chip('Relax').props.accessibilityState).toMatchObject({ selected: true });
    expect(chip('Todos').props.accessibilityState).toMatchObject({ selected: false });
    expect(cardIds()).toEqual(['finde', 'penol']);
  });

  test('el orden va en círculo: Menor precio → Mayor precio → Mejor calificados', async () => {
    await renderList();

    await fireEvent.press(screen.getByRole('button', { name: 'Orden: Mejor calificados' }));
    expect(cardIds()).toEqual(['penol', 'parapente', 'finde']);
    await fireEvent.press(screen.getByRole('button', { name: 'Orden: Menor precio' }));
    expect(cardIds()).toEqual(['finde', 'parapente', 'penol']);
    await fireEvent.press(screen.getByRole('button', { name: 'Orden: Mayor precio' }));
    expect(screen.getByRole('button', { name: 'Orden: Mejor calificados' })).toBeOnTheScreen();
  });

  test('sin coincidencias: «Sin resultados» y la cantidad en 0', async () => {
    await renderList();

    await fireEvent.changeText(searchField(), 'buceo');

    expect(screen.getByRole('header', { name: 'Sin resultados' })).toBeOnTheScreen();
    expect(screen.getByText('Prueba con otro nombre o quita algunos filtros.')).toBeOnTheScreen();
    expect(screen.getByText('0 planes')).toBeOnTheScreen();
    expect(cardIds()).toEqual([]);
  });

  test('la hoja de filtros ofrece los destinos de la lista y filtra sin volver a consultar', async () => {
    const catalog = await renderList();

    await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }));
    await advanceTime(600);
    const sheet = within(screen.getByTestId('filters-sheet'));
    expect(sheet.getByTestId('destination-El Peñol')).toBeOnTheScreen();
    expect(sheet.getByTestId('destination-Guatapé')).toBeOnTheScreen();
    await fireEvent.press(sheet.getByTestId('destination-El Peñol'));
    await fireEvent.press(sheet.getByText('Aplicar filtros'));
    await advanceTime(600);

    expect(cardIds()).toEqual(['penol']);
    expect(screen.getByRole('button', { name: 'Filtros' }).props.accessibilityValue).toEqual({ text: '1 activo' });
    expect(catalog.requestedAgencyIds).toEqual(['ag']);

    await fireEvent.press(screen.getByRole('button', { name: 'Quitar filtro: El Peñol' }));
    expect(cardIds()).toHaveLength(3);
  });

  test('tocar una tarjeta abre su ficha', async () => {
    await renderList();

    await fireEvent.press(screen.getByRole('button', { name: /^El Peñol y malecón — medio día, / }));

    expect(fakeRouter.push).toHaveBeenCalledWith('/plan/penol');
  });

  test('«Volver» vuelve atrás; abierta en frío, va a la página de la agencia', async () => {
    await renderList();

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace).toHaveBeenCalledWith('/agencia/ag');

    fakeRouter.canGoBack.mockImplementation(() => true);
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);
  });

  test('una agencia que no existe: «Agencia no disponible», sin buscador', async () => {
    await renderList({ kind: 'agency', agencyId: 'otra' });

    expect(screen.getByRole('header', { name: 'Agencia no disponible' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Buscar en los planes de la agencia')).toBeNull();
  });

  test('las tarjetas entran escalonadas', async () => {
    await renderList();

    expect(screen.getByTestId('plan-list-item-parapente').props.entering).toBeDefined();
  });

  test('en oscuro el fondo sale de la paleta oscura', async () => {
    await renderList(AGENCY, { mode: 'dark' });

    expect(styleOf(screen.getByTestId('screen-PlanListView')).backgroundColor).toBe(darkPalette.background);
  });
});

describe('carga', () => {
  test('mientras carga, el esqueleto de la lista con la cabecera', async () => {
    const catalog = testCatalog();
    catalog.gate = createGate();
    await renderList(AGENCY, { catalog });

    expect(screen.getByTestId('catalog-skeleton', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Planes publicados' })).toBeOnTheScreen();
  });

  test('si falla: «Sin conexión» y «Reintentar» vuelve a cargar', async () => {
    const catalog = testCatalog();
    catalog.failure = new Error('sin red');
    await renderList(AGENCY, { catalog });

    expect(screen.getByRole('header', { name: 'Sin conexión' })).toBeOnTheScreen();
    catalog.failure = null;
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(cardIds()).toHaveLength(3);
    expect(catalog.requestedAgencyIds).toEqual(['ag', 'ag']);
  });
});

describe('planes de una sección', () => {
  test('el título y el subtítulo de la sección, y cada tarjeta con su salida del fin de semana', async () => {
    const catalog = await renderList(WEEKEND);

    expect(catalog.searches).toHaveLength(1);
    expect(screen.getByRole('header', { name: 'Para este fin de semana' })).toBeOnTheScreen();
    expect(screen.getByText('Salen el domingo 29 de noviembre')).toBeOnTheScreen();
    expect(within(screen.getByTestId('plan-list-card-parapente')).getByText('dom, 29 nov: 15 cupos')).toBeOnTheScreen();
    expect(within(screen.getByTestId('plan-list-card-parapente')).getByText('Guatapé, 1 día')).toBeOnTheScreen();
  });

  test('buscador para la sección y el orden del carril primero', async () => {
    await renderList(WEEKEND);

    expect(screen.getByLabelText('Buscar en estos planes').props.placeholder).toBe('Buscar en estos planes…');
    expect(screen.getByRole('button', { name: 'Orden: Próxima salida' })).toBeOnTheScreen();
  });

  test('«Volver» abierta en frío va a Explorar', async () => {
    await renderList(WEEKEND);

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

    expect(fakeRouter.replace).toHaveBeenCalledWith('/');
  });

  test('sin planes hoy: «Sin planes por ahora», sin buscador ni chips', async () => {
    await renderList({ kind: 'section', section: 'topRated' }, { catalog: testCatalog([PLANS[2]!]) });

    expect(screen.getByRole('header', { name: 'Mejor calificados' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Sin planes por ahora' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Buscar en estos planes')).toBeNull();
    expect(screen.queryByTestId('category-chips')).toBeNull();
  });
});

describe('comparar desde la lista (T11)', () => {
  const tray = () => screen.queryByTestId('compare-tray');
  const inTray = () => within(screen.getByTestId('compare-tray'));
  const compareButtonOf = (id: string) =>
    within(screen.getByTestId(`plan-list-item-${id}`)).getByRole('button', { name: /^(Agregar a|Quitar de) comparar: / });
  const listPaddingBottom = () => StyleSheet.flatten(screen.getByTestId('plan-list-scroll').props.contentContainerStyle).paddingBottom;
  /** Deja correr la entrada de la bandeja (220 ms). */
  const settleTray = () => advanceTime(400);

  test.each([
    ['de una agencia', AGENCY],
    ['de una sección', WEEKEND],
  ])('cada tarjeta de la lista %s trae «Agregar a comparar», hermano de la tarjeta (no la abre)', async (_, scope) => {
    await renderList(scope);

    expect(screen.getAllByRole('button', { name: /^Agregar a comparar: / })).toHaveLength(3);
    await fireEvent.press(compareButtonOf('penol'));

    expect(compareSelection().map((p) => p.id)).toEqual(['penol']);
    expect(compareButtonOf('penol').props.accessibilityLabel).toBe('Quitar de comparar: El Peñol y malecón — medio día');
    expect(fakeRouter.push).not.toHaveBeenCalled();
  });

  test('con un plan elegido aparece la bandeja de Explorar, a 16 del borde (sin barra de pestañas), fuera del scroll', async () => {
    await renderList();
    expect(tray()).toBeNull();

    await fireEvent.press(compareButtonOf('finde'));
    await settleTray();

    expect(inTray().getByText('1 de 3 planes')).toBeOnTheScreen();
    expect(inTray().getByText('Elige al menos 2 planes')).toBeOnTheScreen();
    expect(within(screen.getByTestId('plan-list-scroll')).queryByTestId('compare-tray')).toBeNull();
    expect(styleOf(screen.getByTestId('compare-tray-float'))).toMatchObject({ position: 'absolute', left: 16, right: 16, bottom: 16 });
  });

  test('«Comparar (2)» abre el comparador con la selección, en el orden en que se eligió', async () => {
    await renderList();
    await fireEvent.press(compareButtonOf('penol'));
    await fireEvent.press(compareButtonOf('parapente'));
    await settleTray();

    await fireEvent.press(inTray().getByRole('button', { name: 'Comparar (2)' }));

    expect(fakeRouter.push).toHaveBeenCalledWith('/comparar?ids=penol,parapente');
    expect(plansToCompare()!.map((p) => p.id)).toEqual(['penol', 'parapente']);
  });

  test('la lista suma el alto de la bandeja (y 12 de aire) a su holgura: la última tarjeta no queda tapada', async () => {
    await renderList();
    expect(listPaddingBottom()).toBe(40);

    await fireEvent.press(compareButtonOf('finde'));
    await settleTray();
    await fireEvent(screen.getByTestId('compare-tray-float'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 358, height: 150 } } });

    expect(listPaddingBottom()).toBe(40 + 150 + 12);

    await fireEvent.press(inTray().getByText('Limpiar'));
    await settleTray();
    expect(tray()).toBeNull();
    expect(listPaddingBottom()).toBe(40);
  });

  test('lo elegido en Explorar o en la ficha ya viene marcado y en la bandeja (es la misma selección)', async () => {
    const elsewhere = plan('otro', 'Café en Jardín');
    toggleCompared(elsewhere);
    toggleCompared(PLANS[2]!);

    await renderList();
    await settleTray();

    expect(compareButtonOf('penol').props.accessibilityLabel).toBe('Quitar de comparar: El Peñol y malecón — medio día');
    expect(inTray().getByText('2 de 3 planes')).toBeOnTheScreen();
    // El que no es de esta lista también sigue elegido (con su foto y título en la bandeja).
    expect(inTray().getByText('Café en Jardín')).toBeOnTheScreen();
  });

  test('sin planes no hay qué comparar: ni botones ni bandeja vacía', async () => {
    await renderList(WEEKEND, { catalog: testCatalog([]) });

    expect(screen.queryByRole('button', { name: /^Agregar a comparar: / })).toBeNull();
    expect(tray()).toBeNull();
  });
});
