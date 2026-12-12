import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import {
  Agency,
  CatalogSort,
  ExperienceCategory,
  LABEL_EXPERIENCE_CATEGORY,
  localDate,
  Plan,
  PlanDate,
  PlanStatus,
  utcDate,
  VerificationStatus,
  type PlanData,
} from '@/core';
import { clearCompared } from '@/features/catalog/model/compare-selection';
import { CatalogView } from '@/features/catalog/views/CatalogView';
import { darkPalette, lightPalette, linkStyle } from '@/ui/theme';

import { FakeCatalogRepository } from '../../../support/fake-catalog-repository';
import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { advanceTime } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { testTopInset } from '../../../ui/support/render-with-theme';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * Explorar (`FinalExplorar`, D-e): cabecera con el colibrí, buscador y «Filtros», chips Todos + 6
 * categorías, las secciones con planes en carriles («Ver todos» → `/planes/{slug}`) y, con texto,
 * categoría o filtros, el modo resultados (cantidad, orden cíclico y tarjetas de lista). Sin red: el
 * catálogo es un doble. Reloj falso: jueves 26 de noviembre de 2026, 12:00 en Bogotá.
 */

const THURSDAY = utcDate(2026, 11, 26, 17);
const agency = new Agency({
  id: 'ag',
  name: 'Guatapé Destinos SAS',
  rntNumber: '71932',
  commercialRegistration: '21-654321-02',
  verificationStatus: VerificationStatus.verified,
  rntValidUntil: new Date(2099, 0, 1),
});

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
    agency,
    dates: [departure(32)],
    ...overrides,
  });

/** Los del mockup: dos salen este fin de semana, uno es corto y uno es nuevo. */
const PLANS = [
  plan('finde', 'Fin de semana en Guatapé — 2 días', {
    durationText: '2 días / 1 noche',
    durationHours: 36,
    includesLodging: true,
    averageRating: 4.5,
    reviewsCount: 6,
    dates: [departure(29, 22), departure(32)],
  }),
  plan('cascadas', 'Cascadas de San Rafael', {
    category: ExperienceCategory.nature,
    destination: 'San Rafael',
    averageRating: 5,
    reviewsCount: 5,
    dates: [departure(29, 14)],
  }),
  plan('penol', 'El Peñol y malecón — medio día', { durationText: 'Medio día', durationHours: 5, averageRating: 4.3, reviewsCount: 3 }),
  plan('nuevo', 'Ruta del café en finca familiar', { category: ExperienceCategory.culture, averageRating: 0, reviewsCount: 0 }),
];

async function renderExplore({ plans = PLANS, mode = 'light' as const }: { plans?: Plan[]; mode?: 'light' | 'dark' } = {}) {
  await setWindowSize(390, 844);
  const catalog = new FakeCatalogRepository({ plans, availableDestinations: ['Guatapé', 'San Rafael'] });
  await renderScreen(<CatalogView />, { dependencies: testDependencies({ catalog }), mode });
  return catalog;
}

const section = (key: string) => within(screen.getByTestId(`section-${key}`));
const TITLES: Record<string, string> = {
  weekend: 'Para este fin de semana',
  mostBooked: 'Lo más reservado',
  shortTrips: 'En pocas horas',
  categories: 'Explora por categoría',
  topRated: 'Mejor calificados',
};
/** Títulos de las secciones pintadas, en orden (cada una con su encabezado). */
const sectionTitles = () =>
  screen.getAllByTestId(/^section-[a-zA-Z]+$/).map((s) => {
    const key = String(s.props.testID).replace('section-', '');
    expect(within(s).getByRole('header', { name: TITLES[key] })).toBeOnTheScreen();
    return TITLES[key];
  });
const chip = (label: string) => within(screen.getByTestId('category-chips')).getByRole('button', { name: label });
const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const searchField = () => screen.getByLabelText('Buscar planes');

async function typeAndSearch(text: string) {
  await fireEvent.changeText(searchField(), text);
  await fireEvent(searchField(), 'submitEditing');
}

beforeEach(() => {
  // La selección para comparar vive toda la sesión (no se vacía al desmontar Explorar).
  clearCompared();
  jest.useFakeTimers({ now: THURSDAY });
  resetFakeRouter();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(async () => {
  await restoreWindowSize();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('cabecera', () => {
  test('colibrí, «Descubre Antioquia» como encabezado 28/800, buscador y «Filtros»', async () => {
    await renderExplore();

    expect(screen.getByTestId('diverso-logo', { includeHiddenElements: true })).toBeTruthy();
    const title = screen.getByRole('header', { name: 'Descubre Antioquia' });
    expect(styleOf(title)).toMatchObject({ fontSize: 28, fontFamily: 'Manrope_800ExtraBold' });
    expect(searchField().props.placeholder).toBe('Guatapé, café, parapente…');
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeOnTheScreen();
  });

  test('el contenido no pasa bajo la barra de estado: velo fijo del fondo y el scroll empieza debajo', async () => {
    await renderExplore();

    const backdrop = screen.getByTestId('status-bar-backdrop', { includeHiddenElements: true });
    expect(styleOf(backdrop)).toMatchObject({ position: 'absolute', top: 0, height: testTopInset, backgroundColor: lightPalette.background });
    const content = StyleSheet.flatten(screen.getByTestId('catalog-scroll').props.contentContainerStyle);
    expect(content.paddingTop).toBeGreaterThan(testTopInset);
  });

  test('en oscuro el fondo y el título salen de la paleta oscura', async () => {
    await renderExplore({ mode: 'dark' });

    expect(styleOf(screen.getByTestId('screen-CatalogView')).backgroundColor).toBe(darkPalette.background);
    expect(styleOf(screen.getByRole('header', { name: 'Descubre Antioquia' })).color).toBe(darkPalette.ink);
  });
});

describe('secciones', () => {
  test('solo las secciones con planes, en el orden del mockup', async () => {
    await renderExplore();

    expect(sectionTitles()).toEqual([
      'Para este fin de semana',
      'Lo más reservado',
      'En pocas horas',
      'Explora por categoría',
      'Mejor calificados',
    ]);
    expect(section('weekend').getByText('Salen el domingo 29 de noviembre')).toBeOnTheScreen();
    expect(section('topRated').getByText('5 estrellas en reseñas verificadas')).toBeOnTheScreen();
  });

  test('sin planes cortos ni de 4.8 con 3 reseñas, esas secciones no se pintan', async () => {
    await renderExplore({ plans: [PLANS[0]!, PLANS[3]!] });

    expect(sectionTitles()).toEqual(['Para este fin de semana', 'Lo más reservado', 'Explora por categoría']);
    expect(screen.queryByTestId('section-shortTrips')).toBeNull();
    expect(screen.queryByTestId('section-topRated')).toBeNull();
  });

  test('cada sección con su tarjeta: carril con los cupos de la salida del fin de semana, ancha, compacta y mosaicos', async () => {
    await renderExplore();

    expect(section('weekend').getByTestId('plan-rail-card-finde')).toHaveTextContent(/22 cupos/);
    expect(section('weekend').getByTestId('plan-rail-card-cascadas')).toBeOnTheScreen();
    expect(section('mostBooked').getByTestId('plan-wide-card-finde')).toBeOnTheScreen();
    expect(section('mostBooked').getAllByText('Verificada RNT', { exact: false }).length).toBeGreaterThan(0);
    expect(section('shortTrips').getByTestId('plan-compact-card-penol')).toBeOnTheScreen();
    expect(section('topRated').getByTestId('plan-wide-card-cascadas')).toBeOnTheScreen();
    const tiles = section('categories').getAllByTestId(/^category-tile-(?!scrim)[a-z]+$/).map((t) => t.props.testID);
    expect(tiles).toEqual(['category-tile-naturaleza', 'category-tile-cultura', 'category-tile-relax']);
  });

  test.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('«Lo más reservado» es la única sección teñida (%s): franja menta, subtítulo legible y tarjetas con su borde', async (_name, mode, p) => {
    await renderExplore({ mode });

    expect(styleOf(screen.getByTestId('section-mostBooked'))).toMatchObject({ backgroundColor: p.mint, paddingVertical: 20 });
    expect(styleOf(section('mostBooked').getByText('Los que más viajeros eligen y reseñan')).color).toBe(p.inkSecondary);
    expect(styleOf(section('mostBooked').getByTestId('plan-wide-card-finde')).borderColor).toBe(p.mintBorder);
    for (const key of ['weekend', 'shortTrips', 'categories', 'topRated']) {
      expect(styleOf(screen.getByTestId(`section-${key}`)).backgroundColor).toBeUndefined();
    }
    expect(styleOf(section('topRated').getByTestId('plan-wide-card-cascadas')).borderColor).toBe(p.border);
  });

  test('«Ver todos» va en tinta y subrayado, sin verde', async () => {
    await renderExplore();

    expect(styleOf(section('weekend').getByText('Ver todos', { includeHiddenElements: true }))).toMatchObject(linkStyle(lightPalette));
  });

  test('los carriles encajan cada tarjeta (snap al ancho + 12)', async () => {
    await renderExplore();

    expect(screen.getByTestId('rail-weekend').props.snapToInterval).toBe(220 + 12);
    expect(screen.getByTestId('rail-mostBooked').props.snapToInterval).toBe(296 + 12);
    expect(screen.getByTestId('rail-categories').props.snapToInterval).toBe(140 + 12);
  });

  test('«Ver todos» de cada sección de planes navega a su lista; categorías no tiene', async () => {
    await renderExplore();

    await fireEvent.press(section('weekend').getByRole('button', { name: 'Ver todos: Para este fin de semana' }));
    expect(fakeRouter.push).toHaveBeenLastCalledWith('/planes/fin-de-semana');
    await fireEvent.press(section('mostBooked').getByRole('button', { name: /^Ver todos/ }));
    expect(fakeRouter.push).toHaveBeenLastCalledWith('/planes/mas-reservados');
    await fireEvent.press(section('shortTrips').getByRole('button', { name: /^Ver todos/ }));
    expect(fakeRouter.push).toHaveBeenLastCalledWith('/planes/pocas-horas');
    await fireEvent.press(section('topRated').getByRole('button', { name: /^Ver todos/ }));
    expect(fakeRouter.push).toHaveBeenLastCalledWith('/planes/mejor-calificados');
    expect(section('categories').queryByRole('button', { name: /^Ver todos/ })).toBeNull();
  });

  test('las tarjetas anchas comparan sin abrir la ficha', async () => {
    await renderExplore();

    await fireEvent.press(section('mostBooked').getAllByRole('button', { name: /^Agregar a comparar: / })[0]!);
    await advanceTime(400);

    expect(within(screen.getByTestId('compare-tray')).getByText('1 de 3 planes')).toBeOnTheScreen();
    expect(section('mostBooked').getByRole('button', { name: /^Quitar de comparar: / })).toBeOnTheScreen();
    expect(fakeRouter.push).not.toHaveBeenCalled();
  });

  test('tocar una tarjeta abre su ficha', async () => {
    await renderExplore();

    await fireEvent.press(section('shortTrips').getByRole('button', { name: /^El Peñol y malecón — medio día, / }));

    expect(fakeRouter.push).toHaveBeenCalledWith('/plan/penol');
  });

  test('las secciones entran escalonadas', async () => {
    await renderExplore();

    expect(screen.getByTestId('section-weekend').props.entering).toBeDefined();
  });

  test('con reduce motion las secciones aparecen sin animación', async () => {
    enableReduceMotion();
    await renderExplore();
    await settleReduceMotion();

    expect(screen.getByTestId('section-weekend').props.entering).toBeUndefined();
  });
});

describe('chips de categoría', () => {
  test('«Todos» y las 6 categorías; al entrar, «Todos» es el elegido', async () => {
    await renderExplore();

    const labels = within(screen.getByTestId('category-chips'))
      .getAllByRole('button')
      .map((b) => b.props.accessibilityLabel);
    expect(labels).toEqual(['Todos', 'Aventura', 'Naturaleza', 'Cultura', 'Gastronomía', 'Relax', 'Urbano']);
    expect(chip('Todos').props.accessibilityState).toMatchObject({ selected: true });
    expect(chip('Cultura').props.accessibilityState).toMatchObject({ selected: false });
  });

  test('tocar una categoría la elige, consulta con ella y pasa a resultados; «Todos» vuelve a las secciones', async () => {
    const catalog = await renderExplore();

    await fireEvent.press(chip('Cultura'));

    expect(catalog.searches.at(-1)!.category).toBe(ExperienceCategory.culture);
    expect(chip('Cultura').props.accessibilityState).toMatchObject({ selected: true });
    expect(chip('Todos').props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.getByTestId('results')).toBeOnTheScreen();
    expect(screen.queryByTestId('section-weekend')).toBeNull();

    await fireEvent.press(chip('Todos'));

    expect(catalog.searches.at(-1)!.category).toBeNull();
    expect(screen.getByTestId('section-weekend')).toBeOnTheScreen();
    expect(screen.queryByTestId('results')).toBeNull();
  });

  test('tocar la categoría elegida la suelta (vuelve a «Todos»)', async () => {
    const catalog = await renderExplore();
    await fireEvent.press(chip('Relax'));

    await fireEvent.press(chip('Relax'));

    expect(catalog.searches.at(-1)!.category).toBeNull();
    expect(chip('Todos').props.accessibilityState).toMatchObject({ selected: true });
  });

  test('un mosaico de «Explora por categoría» elige su chip y muestra los resultados', async () => {
    const catalog = await renderExplore();

    await fireEvent.press(section('categories').getByRole('button', { name: LABEL_EXPERIENCE_CATEGORY[ExperienceCategory.nature] }));

    expect(catalog.searches.at(-1)!.category).toBe(ExperienceCategory.nature);
    expect(chip('Naturaleza').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('results')).toBeOnTheScreen();
  });
});

describe('modo resultados', () => {
  test('con texto buscado: cantidad, tarjetas de lista (con comparar) y orden', async () => {
    await renderExplore();

    await typeAndSearch('guatape');

    const results = within(screen.getByTestId('results'));
    expect(results.getByText('4 planes')).toBeOnTheScreen();
    expect(results.getAllByTestId(/^plan-list-card-[a-z]+$/)).toHaveLength(4);
    expect(results.getAllByRole('button', { name: /^Agregar a comparar: / })).toHaveLength(4);
    expect(results.getByRole('button', { name: 'Orden: Mejor calificados' })).toHaveTextContent(/Mejor calificados$/);
  });

  test('escribir sin buscar no cambia de modo', async () => {
    await renderExplore();

    await fireEvent.changeText(searchField(), 'guatape');

    expect(screen.getByTestId('section-weekend')).toBeOnTheScreen();
    expect(screen.queryByTestId('results')).toBeNull();
  });

  test('«1 plan» en singular', async () => {
    await renderExplore({ plans: [PLANS[1]!] });

    await typeAndSearch('cascadas');

    expect(within(screen.getByTestId('results')).getByText('1 plan')).toBeOnTheScreen();
  });

  test('el orden va en círculo y cada cambio consulta con el nuevo', async () => {
    const catalog = await renderExplore();
    await typeAndSearch('guatape');
    const sortButton = () => within(screen.getByTestId('results')).getByRole('button', { name: /^Orden:/ });

    await fireEvent.press(sortButton());
    expect(sortButton()).toHaveTextContent(/Menor precio$/);
    expect(catalog.searches.at(-1)!.sort).toBe(CatalogSort.priceAsc);

    await fireEvent.press(sortButton());
    expect(sortButton()).toHaveTextContent(/Mayor precio$/);
    expect(catalog.searches.at(-1)!.sort).toBe(CatalogSort.priceDesc);

    await fireEvent.press(sortButton());
    expect(sortButton()).toHaveTextContent(/Mejor calificados$/);
    expect(catalog.searches.at(-1)!.sort).toBe(CatalogSort.rating);
  });

  test('sin planes: «Sin resultados»', async () => {
    const catalog = await renderExplore();
    catalog.plans = [];

    await typeAndSearch('nada');

    expect(screen.getByText('Sin resultados')).toBeOnTheScreen();
    expect(screen.getByText('Prueba con otro destino o quita algunos filtros.')).toBeOnTheScreen();
  });

  test('con planes pero ninguno reservable (sin secciones) se listan todos en vez de una pantalla vacía', async () => {
    await renderExplore({ plans: [plan('agotado', 'Plan agotado', { dates: [departure(29, 0)] })] });

    expect(screen.queryByTestId('section-weekend')).toBeNull();
    expect(within(screen.getByTestId('results')).getByTestId('plan-list-card-agotado')).toBeOnTheScreen();
  });

  test('los filtros activos se ven como chips que se quitan uno por uno', async () => {
    const catalog = await renderExplore();
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Filtros' }));
    });
    await advanceTime(600);
    await fireEvent.press(within(screen.getByTestId('filters-sheet')).getByTestId('destination-San Rafael'));
    await fireEvent.press(within(screen.getByTestId('filters-sheet')).getByText('Aplicar filtros'));
    await advanceTime(600);

    const chips = within(screen.getByTestId('active-filters'));
    expect(chips.getByText('San Rafael')).toBeOnTheScreen();
    expect(screen.getByTestId('results')).toBeOnTheScreen();

    await fireEvent.press(chips.getByRole('button', { name: 'Quitar filtro: San Rafael' }));

    expect(catalog.searches.at(-1)!.destination).toBeNull();
    expect(screen.queryByTestId('active-filters')).toBeNull();
    expect(screen.getByTestId('section-weekend')).toBeOnTheScreen();
  });
});

describe('carga y errores', () => {
  test('mientras carga, el esqueleto de las secciones', async () => {
    await setWindowSize(390, 844);
    const catalog = new FakeCatalogRepository({ plans: PLANS });
    catalog.gate = { promise: new Promise(() => {}), resolve: () => {} } as never;

    await renderScreen(<CatalogView />, { dependencies: testDependencies({ catalog }) });

    // Decorativo: oculto al lector de pantalla.
    expect(screen.getByTestId('catalog-skeleton', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByTestId('section-weekend')).toBeNull();
  });

  test('sin conexión: «Sin conexión» con el detalle y «Reintentar» vuelve a cargar', async () => {
    await setWindowSize(390, 844);
    const catalog = new FakeCatalogRepository({ plans: PLANS });
    catalog.failure = new Error('sin red');
    await renderScreen(<CatalogView />, { dependencies: testDependencies({ catalog }) });

    expect(screen.getByText('Sin conexión')).toBeOnTheScreen();
    expect(screen.getByText('No pudimos cargar los planes. Revisa tu conexión e intenta de nuevo.')).toBeOnTheScreen();
    catalog.failure = null;

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(catalog.searches).toHaveLength(2);
    expect(screen.getByTestId('section-weekend')).toBeOnTheScreen();
  });

  test('tirar para actualizar vuelve a consultar sin perder lo que se ve', async () => {
    const catalog = await renderExplore();

    const refreshControl = screen.getByTestId('catalog-scroll').props.refreshControl;
    await act(async () => refreshControl.props.onRefresh());

    expect(catalog.searches).toHaveLength(2);
    expect(screen.getByTestId('section-weekend')).toBeOnTheScreen();
    expect(screen.getByTestId('catalog-scroll').props.refreshControl.props.refreshing).toBe(false);
  });
});
