import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Agency, AgencySummary, ExperienceCategory, Plan, PlanStatus, VerificationStatus } from '@/core';
import { AgencyView } from '@/features/agencies/views/AgencyView';
import { darkPalette, lightPalette, linkStyle, type ThemeMode } from '@/ui/theme';

import { FakeCatalogRepository } from '../../../support/fake-catalog-repository';
import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { createGate } from '../../../support/gate';
import { paintsAbove } from '../../../support/paint-order';
import { advanceTime, getAnimatedStyle } from '../../../support/reanimated';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { icons } from '../../../ui/support/render-with-theme';
import { settleScreen } from '../../bookings/support';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));
// `StatusBar` de expo-status-bar no pinta nada: el doble deja ver qué estilo pide.
jest.mock('expo-status-bar', () => {
  const { createElement } = require('react');
  const { View: RNView } = require('react-native');
  return { StatusBar: ({ style }: { style?: string }) => createElement(RNView, { testID: 'status-bar', barStyle: style }) };
});
const mockOpenPlan = jest.fn();
jest.mock('@/features/plan/navigation/open-plan', () => ({
  ...jest.requireActual('@/features/plan/navigation/open-plan'),
  useOpenPlan: () => mockOpenPlan,
}));

/**
 * La página de una agencia como `FinalAgencia`: portada de 220 con el degradado y «Volver» de vidrio
 * fijo; la hoja que la monta 28 con el avatar de 68 (aro de 4 del fondo) ENCIMA de la portada, el
 * nombre 26/800, la meta, la tarjeta «Agencia verificada · Registro Nacional de Turismo {rnt}» (el RNT
 * sale de `plans[0].agency`), la descripción, «Planes publicados (N)» con «Ver todos» → T8, y el carril
 * de `PlanRailCard` 220 × 240 que abre la ficha desde la foto (container transform de T10).
 */

const embedded = new Agency({
  id: 'ag-guatape',
  name: 'Guatapé Destinos SAS',
  rntNumber: '71932',
  commercialRegistration: '999',
  verificationStatus: VerificationStatus.verified,
});

const plan = (id: string, title: string, durationText: string, photo: string | null) =>
  new Plan({
    id,
    agencyId: 'ag-guatape',
    title,
    destination: 'Guatapé',
    category: ExperienceCategory.nature,
    priceCop: 475000,
    status: PlanStatus.published,
    durationText,
    photos: photo === null ? [] : [photo],
    averageRating: 4.5,
    reviewsCount: 6,
    agency: embedded,
  });

const PLANS = [
  plan('p1', 'Fin de semana en Guatapé — 2 días', '2 días / 1 noche', 'https://fotos.test/penol.jpg'),
  plan('p2', 'Guatapé Premium con vuelo panorámico', '1 día', 'https://fotos.test/vuelo.jpg'),
  plan('p3', 'El Peñol y malecón — medio día', 'Medio día', null),
];

const guatape = new AgencySummary({
  id: 'ag-guatape',
  name: 'Guatapé Destinos SAS',
  city: 'Guatapé',
  description: 'Especialistas en Guatapé y el Peñol. Salidas diarias desde Medellín en vans confortables.',
  planCount: 3,
  rating: 4.6,
  reviewsTotal: 14,
  coverUrl: 'https://fotos.test/portada.jpg',
});

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const sheet = () => within(screen.getByTestId('agency-sheet'));

function testCatalog(plans: Plan[] = PLANS) {
  return new FakeCatalogRepository({ publicAgencies: [guatape], plansByAgency: { 'ag-guatape': plans } });
}

async function renderPage({ catalog = testCatalog(), mode = 'light', agencyId = 'ag-guatape' }: { catalog?: FakeCatalogRepository; mode?: ThemeMode; agencyId?: string } = {}) {
  await renderScreen(<AgencyView agencyId={agencyId} />, { dependencies: testDependencies({ catalog }), mode });
  await settleScreen();
  return catalog;
}

async function scrollTo(y: number) {
  await fireEvent.scroll(screen.getByTestId('agency-scroll'), {
    nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: 1400 }, layoutMeasurement: { width: 390, height: 844 } },
  });
}

beforeEach(async () => {
  resetFakeRouter();
  mockOpenPlan.mockClear();
  await setWindowSize(390, 844);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(async () => {
  await restoreWindowSize();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('portada y «Volver»', () => {
  test('portada de 220 con la foto y el degradado de arriba; «Volver» de vidrio de 48 fijo, fuera del scroll', async () => {
    await renderPage();

    const hero = screen.getByTestId('agency-hero');
    expect(styleOf(hero)).toMatchObject({ height: 220, overflow: 'hidden' });
    expect(within(hero).getByTestId('agency-cover-photo').props.source).toEqual([{ uri: 'https://fotos.test/portada.jpg' }]);
    expect(styleOf(within(hero).getByTestId('agency-hero-gradient', { includeHiddenElements: true })).backgroundImage).toBe(
      'linear-gradient(180deg, rgba(18,18,18,0.3) 0%, rgba(18,18,18,0) 40%)',
    );
    const back = screen.getByRole('button', { name: 'Volver' });
    expect(styleOf(back)).toMatchObject({ width: 48, height: 48, backgroundColor: lightPalette.glassButton, position: 'absolute', top: 29, left: 16 });
    expect(within(screen.getByTestId('agency-scroll')).queryByRole('button', { name: 'Volver' })).toBeNull();
  });

  test('«Volver» sin historial lleva a la lista de agencias', async () => {
    await renderPage();
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace).toHaveBeenCalledWith('/agencias');
  });

  test('con la foto bajo la barra de estado los íconos son claros; al subir la hoja aparece la barra de arriba con el nombre', async () => {
    jest.useFakeTimers();
    await renderPage();
    await advanceTime(16);
    const statusBar = () => screen.queryByTestId('status-bar', { includeHiddenElements: true });
    const topBar = () => screen.getByTestId('agency-top-bar', { includeHiddenElements: true });
    const opacity = () => (getAnimatedStyle(topBar()) as { opacity?: number }).opacity;

    expect(statusBar()?.props.barStyle).toBe('light');
    expect(opacity()).toBe(0);
    // Zona segura 24: botones a 29, barra de 82; la hoja (y = 192 − scroll) llega a la fila en 220 − 28 − 82 − 16 = 94.
    await scrollTo(140);
    await advanceTime(16);
    expect(statusBar()).toBeNull();
    expect(opacity()).toBe(1);
    expect(within(topBar()).getByText('Guatapé Destinos SAS', { includeHiddenElements: true })).toBeTruthy();
    await scrollTo(10);
    await advanceTime(16);
    expect(statusBar()?.props.barStyle).toBe('light');
  });
});

describe('hoja', () => {
  test('monta la portada 28 con radio 28 y el fondo de la página', async () => {
    await renderPage();

    expect(styleOf(screen.getByTestId('agency-sheet'))).toMatchObject({
      marginTop: -28,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      backgroundColor: lightPalette.background,
      paddingHorizontal: 16,
    });
  });

  test('avatar de 68 con aro de 4 del color del fondo, subido 26 sobre la portada', async () => {
    await renderPage();

    const ring = screen.getByTestId('agency-avatar-ring');
    expect(styleOf(ring)).toMatchObject({ width: 68, height: 68, borderRadius: 34, borderWidth: 4, borderColor: lightPalette.background, marginTop: -26 });
    expect(styleOf(within(ring).getByTestId('agency-avatar'))).toMatchObject({ width: 60, height: 60 });
    expect(within(ring).getByText('GD')).toBeOnTheScreen();
  });

  test('el avatar queda ENCIMA de la portada (orden de pintado o `zIndex`)', async () => {
    await renderPage();

    const avatar = screen.getByTestId('agency-avatar-ring');
    const hero = screen.getByTestId('agency-hero');
    expect(paintsAbove(avatar, hero)).toBe(true);
    expect(paintsAbove(avatar, within(hero).getByTestId('agency-cover-photo'))).toBe(true);
    expect(paintsAbove(avatar, within(hero).getByTestId('agency-hero-gradient', { includeHiddenElements: true }))).toBe(true);
  });

  test('nombre 26/31/800 como encabezado y la meta «★ 4.6 (14) · Guatapé · 3 planes» en 14, que se parte si no cabe', async () => {
    await renderPage();

    expect(styleOf(sheet().getByRole('header', { name: 'Guatapé Destinos SAS' }))).toMatchObject({
      fontSize: 26,
      lineHeight: 31,
      fontFamily: 'Manrope_800ExtraBold',
      letterSpacing: -0.52,
      color: lightPalette.ink,
    });
    expect(styleOf(sheet().getByText('4.6 (14)'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    expect(styleOf(sheet().getByText('Guatapé'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
    expect(styleOf(sheet().getByText('3 planes'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
    expect(styleOf(screen.getByTestId('agency-meta'))).toMatchObject({ flexWrap: 'wrap', columnGap: 12 });
    const star = within(screen.getByTestId('agency-meta')).getByTestId('icon-star', { includeHiddenElements: true });
    expect(styleOf(star)).toMatchObject({ fontSize: 15, color: lightPalette.ink });
  });

  test('«Agencia verificada · Registro Nacional de Turismo 71932» con el RNT del primer plan', async () => {
    await renderPage();

    const card = screen.getByTestId('agency-rnt-card');
    expect(styleOf(card)).toMatchObject({
      borderRadius: 20,
      backgroundColor: lightPalette.surface,
      borderWidth: 1,
      borderColor: lightPalette.border,
      paddingVertical: 14,
      paddingHorizontal: 18,
      gap: 14,
    });
    expect(card.props.accessibilityLabel).toBe('Agencia verificada, Registro Nacional de Turismo 71932');
    expect(styleOf(within(card).getByText('Agencia verificada'))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    expect(styleOf(within(card).getByText('Registro Nacional de Turismo 71932'))).toMatchObject({
      fontSize: 13,
      fontFamily: 'Manrope_600SemiBold',
      color: lightPalette.muted,
    });
    expect(styleOf(within(card).getByTestId('agency-rnt-icon'))).toMatchObject({ width: 42, height: 42, borderRadius: 21, backgroundColor: lightPalette.mint });
    expect(icons('shield-check')[0]).toMatchObject({ size: 21, color: lightPalette.onMint });
  });

  test('la descripción en 15/23/500 `body`', async () => {
    await renderPage();

    expect(styleOf(sheet().getByText(guatape.description))).toMatchObject({ fontSize: 15, lineHeight: 23, fontFamily: 'Manrope_500Medium', color: lightPalette.body });
  });
});

describe('planes publicados', () => {
  test('«Planes publicados (3)» 18/800 y «Ver todos» 14/700 de la marca, que lleva a `/agencia/{id}/planes` (T8)', async () => {
    await renderPage();

    expect(styleOf(sheet().getByRole('header', { name: 'Planes publicados (3)' }))).toMatchObject({ fontSize: 18, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    expect(styleOf(sheet().getByText('Ver todos'))).toMatchObject({ fontSize: 14, fontFamily: 'Manrope_700Bold', ...linkStyle(lightPalette) });
    await fireEvent.press(screen.getByRole('button', { name: 'Ver todos los planes de Guatapé Destinos SAS' }));
    expect(fakeRouter.push).toHaveBeenCalledWith('/agencia/ag-guatape/planes');
  });

  test('carril de `PlanRailCard` de agencia: 220 de ancho, foto de 240, solo la duración y sin insignia de cupos', async () => {
    await renderPage();

    const rail = within(screen.getByTestId('agency-plans-rail'));
    expect(rail.getAllByTestId(/^plan-rail-card-p\d$/)).toHaveLength(3);
    expect(styleOf(rail.getByTestId('plan-rail-card-p1'))).toMatchObject({ width: 220 });
    expect(styleOf(rail.getByTestId('plan-rail-card-p1-photo'))).toMatchObject({ width: 220, height: 240 });
    expect(rail.getByText('2 días / 1 noche')).toBeOnTheScreen();
    expect(rail.queryAllByTestId('spots-badge')).toHaveLength(0);
  });

  test('tocar un plan del carril abre la ficha con el plan (se pinta de una) y la ref de su foto (para el container transform)', async () => {
    await renderPage();

    await fireEvent.press(screen.getByRole('button', { name: /^Fin de semana en Guatapé — 2 días, / }));

    expect(mockOpenPlan).toHaveBeenCalledTimes(1);
    const [plan, photoRef] = mockOpenPlan.mock.calls[0] as [{ id: string; mainPhoto: string | null }, { current: { props: { testID?: string } } | null }];
    expect(plan.id).toBe('p1');
    expect(photoRef.current?.props.testID).toBe('plan-rail-card-p1-photo');
    expect(plan.mainPhoto).toBe('https://fotos.test/penol.jpg');
  });

  test('con más de 10 planes el carril lleva los 10 primeros (como los de Explorar); el título cuenta todos', async () => {
    const many = Array.from({ length: 12 }, (_, i) => plan(`m${i}`, `Plan ${i}`, '1 día', null));
    await renderPage({ catalog: testCatalog(many) });

    expect(sheet().getByRole('header', { name: 'Planes publicados (12)' })).toBeOnTheScreen();
    expect(screen.getByTestId('agency-plans-rail').props.data).toHaveLength(10);
  });

  test('sin planes: «Planes publicados (0)», el aviso y ni «Ver todos» ni carril; la tarjeta del RNT sin número', async () => {
    await renderPage({ catalog: testCatalog([]) });

    expect(sheet().getByRole('header', { name: 'Planes publicados (0)' })).toBeOnTheScreen();
    expect(sheet().getByText('Esta agencia no tiene planes disponibles por ahora.')).toBeOnTheScreen();
    expect(screen.queryByText('Ver todos')).toBeNull();
    expect(screen.queryByTestId('agency-plans-rail')).toBeNull();
    const card = screen.getByTestId('agency-rnt-card');
    expect(within(card).getByText('Agencia verificada')).toBeOnTheScreen();
    expect(within(card).queryByText(/Registro Nacional de Turismo/)).toBeNull();
    expect(card.props.accessibilityLabel).toBe('Agencia verificada');
  });

  test('tirar para actualizar vuelve a pedir la agencia', async () => {
    const catalog = await renderPage();
    const refreshControl = screen.getByTestId('agency-scroll').props.refreshControl;
    await act(async () => refreshControl.props.onRefresh());
    expect(catalog.requestedAgencyIds).toEqual(['ag-guatape', 'ag-guatape']);
  });
});

describe('carga, error y no encontrada', () => {
  test('cargando: «Volver» y el marcador de la portada y la hoja (oculto al lector)', async () => {
    const catalog = testCatalog();
    catalog.gate = createGate();
    await renderPage({ catalog });

    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
    expect(screen.getAllByTestId('skeleton', { includeHiddenElements: true }).length).toBeGreaterThan(0);
    expect(screen.queryAllByTestId('skeleton')).toHaveLength(0);
  });

  test('error: «No pudimos cargar la agencia» y «Reintentar» vuelve a cargar', async () => {
    const catalog = testCatalog();
    catalog.failure = new Error('sin red');
    await renderPage({ catalog });

    expect(screen.getByRole('header', { name: 'No pudimos cargar la agencia' })).toBeOnTheScreen();
    catalog.failure = null;
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    await settleScreen();
    expect(screen.getByRole('header', { name: 'Guatapé Destinos SAS' })).toBeOnTheScreen();
  });

  test('no encontrada: «Agencia no disponible» con «Volver»', async () => {
    await renderPage({ agencyId: 'nope' });

    expect(screen.getByRole('header', { name: 'Agencia no disponible' })).toBeOnTheScreen();
    expect(screen.getByText('Esta agencia no existe o ya no tiene planes publicados.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace).toHaveBeenCalledWith('/agencias');
  });
});

describe('temas y anchos', () => {
  test('en oscuro: la hoja, el aro y la tarjeta del RNT con la paleta oscura', async () => {
    await renderPage({ mode: 'dark' });

    expect(styleOf(screen.getByTestId('agency-sheet')).backgroundColor).toBe(darkPalette.background);
    expect(styleOf(screen.getByTestId('agency-avatar-ring')).borderColor).toBe(darkPalette.background);
    expect(styleOf(screen.getByTestId('agency-rnt-card'))).toMatchObject({ backgroundColor: darkPalette.surface, borderColor: darkPalette.border });
  });

  test('en pantallas anchas el contenido va en una columna de 720 centrada (la portada sigue a todo el ancho)', async () => {
    await setWindowSize(1200, 900);
    await renderPage();

    expect(styleOf(screen.getByTestId('agency-column'))).toMatchObject({ width: '100%', maxWidth: 720, alignSelf: 'center' });
  });
});
