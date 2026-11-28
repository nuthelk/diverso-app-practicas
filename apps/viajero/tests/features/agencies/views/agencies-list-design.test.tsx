import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { ScrollView, StyleSheet } from 'react-native';

import { AgencySort, AgencySummary, sortAgencies } from '@/core';
import { AgenciesView } from '@/features/agencies/views/AgenciesView';
import { darkPalette, lightPalette, type ThemeMode } from '@/ui/theme';

import { FakeCatalogRepository } from '../../../support/fake-catalog-repository';
import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { createGate } from '../../../support/gate';
import { paintsAbove } from '../../../support/paint-order';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { settleScreen } from '../../bookings/support';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * La pestaña «Agencias» como `FinalAgencias`: «Agencias» 28/800 con «N verificadas» a la derecha, el
 * segmentado Puntaje / Más planes / Nombre (radios) fijo arriba, y la lista de tarjetas (portada 112
 * con «Verificada RNT», avatar 52 con aro blanco montado sobre la portada, nombre y «★ 4.7 (17) ·
 * Fredonia · 3 planes» que se parte en dos líneas si no cabe), que entra escalonada y vuelve a
 * hacerlo al cambiar el orden.
 */

const cafe = new AgencySummary({
  id: 'ag-cafe',
  name: 'Café y Montaña Tours',
  city: 'Fredonia',
  planCount: 3,
  rating: 4.7,
  reviewsTotal: 17,
  coverUrl: 'https://fotos.test/cafe.jpg',
});
const oeste = new AgencySummary({
  id: 'ag-oeste',
  name: 'Oeste Antioqueño Expediciones',
  city: 'Santa Fe de Antioquia',
  planCount: 2,
  rating: 4.7,
  reviewsTotal: 7,
});
const guatape = new AgencySummary({ id: 'ag-guatape', name: 'Guatapé Destinos SAS', city: 'Guatapé', planCount: 3, rating: 4.6, reviewsTotal: 14 });
const eco = new AgencySummary({ id: 'ag-eco', name: 'EcoAndes Viajes', city: 'Medellín', planCount: 5 });
const ALL = [guatape, eco, oeste, cafe];

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const card = (a: AgencySummary) => screen.getByTestId(`agency-card-${a.id}`);
const inCard = (a: AgencySummary) => within(card(a));
const namesOnScreen = () =>
  screen.getAllByTestId(/^agency-card-ag-[a-z]+$/).map((el) => ALL.find((a) => el.props.testID === `agency-card-${a.id}`)?.name);

async function renderList(list: AgencySummary[] = ALL, { mode = 'light', catalog }: { mode?: ThemeMode; catalog?: FakeCatalogRepository } = {}) {
  const repo = catalog ?? new FakeCatalogRepository({ publicAgencies: list });
  await renderScreen(<AgenciesView />, { dependencies: testDependencies({ catalog: repo }), mode });
  await settleScreen();
  return repo;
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

describe('cabecera', () => {
  test('«Agencias» 28/800 a 7 bajo la zona segura y «4 verificadas» 13/700 `muted`, fuera de la lista', async () => {
    await renderList();

    const title = screen.getByRole('header', { name: 'Agencias' });
    expect(styleOf(title)).toMatchObject({ fontSize: 28, lineHeight: 36, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    expect(styleOf(screen.getByTestId('agencies-header'))).toMatchObject({ paddingTop: 24 + 7, paddingHorizontal: 16, paddingBottom: 14, gap: 16 });
    expect(styleOf(screen.getByText('4 verificadas'))).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_700Bold', color: lightPalette.muted });
    const scroll = within(screen.getByTestId('agencies-scroll'));
    expect(scroll.queryByText('Agencias')).toBeNull();
    expect(scroll.queryByText('4 verificadas')).toBeNull();
  });

  test('una sola agencia: «1 verificada»', async () => {
    await renderList([cafe]);
    expect(screen.getByText('1 verificada')).toBeOnTheScreen();
  });

  test('mientras carga, ni contador ni lista: el esqueleto de tres tarjetas debajo del segmentado', async () => {
    const catalog = new FakeCatalogRepository({ publicAgencies: ALL });
    catalog.gate = createGate();
    await renderList(ALL, { catalog });

    expect(screen.queryByText(/verificada/)).toBeNull();
    // Un `radiogroup` no `accessible` no sale en `getByRole` (L6 gotcha 6): se busca por su id.
    expect(screen.getByTestId('agencies-sort')).toBeOnTheScreen();
    expect(screen.getAllByTestId('skeleton')).toHaveLength(3);
    expect(styleOf(screen.getAllByTestId('skeleton')[0]!)).toMatchObject({ borderRadius: 26 });
  });
});

describe('segmentado de orden', () => {
  test('radios Puntaje / Más planes / Nombre en un `radiogroup` «Ordenar agencias»; Puntaje elegido', async () => {
    await renderList();

    const group = screen.getByTestId('agencies-sort');
    expect(group.props.accessibilityRole).toBe('radiogroup');
    expect(group.props.accessibilityLabel).toBe('Ordenar agencias');
    expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel)).toEqual(['Puntaje', 'Más planes', 'Nombre']);
    expect(screen.getByRole('radio', { name: 'Puntaje' }).props.accessibilityState).toEqual({ checked: true });
  });

  test('ordena reusando `sortAgencies`: por puntaje al llegar, y al elegir Más planes o Nombre', async () => {
    await renderList();
    const expected = (sort: AgencySort) => sortAgencies(ALL, sort).map((a) => a.name);

    expect(namesOnScreen()).toEqual(expected(AgencySort.score));
    await fireEvent.press(screen.getByRole('radio', { name: 'Más planes' }));
    expect(namesOnScreen()).toEqual(expected(AgencySort.mostPlans));
    expect(screen.getByRole('radio', { name: 'Más planes' }).props.accessibilityState).toEqual({ checked: true });
    await fireEvent.press(screen.getByRole('radio', { name: 'Nombre' }));
    expect(namesOnScreen()).toEqual(expected(AgencySort.name));
  });

  test('las tarjetas entran escalonadas (480 ms, 14 px, 50 ms por tarjeta) y se re-escalonan al cambiar el orden', async () => {
    await renderList();
    const item = (a: AgencySummary) => screen.getByTestId(`agencies-list-item-${a.id}`);
    const values = { targetOriginX: 0, targetOriginY: 0, targetWidth: 358, targetHeight: 200, targetGlobalOriginX: 0, targetGlobalOriginY: 0 };

    const first = item(cafe);
    const entrance = first.props.entering(values);
    expect(entrance.initialValues).toEqual({ opacity: 0, transform: [{ translateY: 14 }] });
    expect(item(eco).props.entering).toBeDefined();
    // Mientras no cambie el orden es la misma tarjeta montada (RNTL guarda un elemento por nodo).
    expect(item(cafe)).toBe(first);

    await fireEvent.press(screen.getByRole('radio', { name: 'Nombre' }));
    // Otra lista (otra `key`): las tarjetas se montan de nuevo y vuelven a entrar.
    expect(item(cafe)).not.toBe(first);
    expect(item(cafe).props.entering).toBeDefined();
  });
});

describe('buscador (L28)', () => {
  const field = () => screen.getByLabelText('Buscar agencias');
  const type = (text: string) => fireEvent.changeText(field(), text);

  test('el campo de Explorar (`SearchBar` 52, `surface`), fijo en la cabecera entre el título y el segmentado', async () => {
    await renderList();

    expect(field().props.placeholder).toBe('Buscar agencia o municipio…');
    expect(field().props.returnKeyType).toBe('search');
    const header = within(screen.getByTestId('agencies-header'));
    expect(header.getByLabelText('Buscar agencias')).toBeOnTheScreen();
    expect(within(screen.getByTestId('agencies-scroll')).queryByLabelText('Buscar agencias')).toBeNull();
    // La píldora del buscador (el padre del campo): la misma de Explorar.
    const pill = (field() as unknown as { parent: { props: { style?: unknown } } }).parent;
    expect(styleOf(pill)).toMatchObject({ height: 52, borderRadius: 26, borderWidth: 1, backgroundColor: lightPalette.surface, borderColor: lightPalette.borderStrong });
  });

  test('filtra al escribir, sin tildes ni mayúsculas, por nombre o municipio; sin volver a pedir las agencias', async () => {
    const catalog = await renderList();

    await type('fredonia');
    expect(namesOnScreen()).toEqual(['Café y Montaña Tours']);
    await type('GUATAPE');
    expect(namesOnScreen()).toEqual(['Guatapé Destinos SAS']);
    await type('antioqu');
    expect(namesOnScreen()).toEqual(['Oeste Antioqueño Expediciones']);
    expect(catalog.agencyQueries).toBe(1);
  });

  test('«N verificadas» pasa a «1 de 4 verificadas» mientras se busca, y lo anuncia el lector (región `polite`)', async () => {
    await renderList();
    const count = () => screen.getByTestId('agencies-count');

    expect(count()).toHaveTextContent('4 verificadas');
    expect(count().props.accessibilityLiveRegion).toBe('polite');
    await type('fredonia');
    expect(count()).toHaveTextContent('1 de 4 verificadas');
    await type('');
    expect(count()).toHaveTextContent('4 verificadas');
  });

  test('se combina con el orden: buscando, elegir Nombre ordena lo que quedó', async () => {
    await renderList();

    // «des» está en «Guatapé DEStinos SAS» y en «EcoAnDES Viajes».
    await type('des');
    expect(namesOnScreen()).toEqual(['Guatapé Destinos SAS', 'EcoAndes Viajes']);
    await fireEvent.press(screen.getByRole('radio', { name: 'Nombre' }));
    expect(namesOnScreen()).toEqual(['EcoAndes Viajes', 'Guatapé Destinos SAS']);
  });

  test('con texto, el ✕ «Borrar búsqueda» dentro del campo vuelve a todas', async () => {
    await renderList();
    expect(screen.queryByRole('button', { name: 'Borrar búsqueda' })).toBeNull();

    await type('fredonia');
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar búsqueda' }));

    expect(field().props.value).toBe('');
    expect(namesOnScreen()).toEqual(sortAgencies(ALL, AgencySort.score).map((a) => a.name));
  });

  test('sin coincidencias: «Sin resultados» con lo buscado y «Limpiar búsqueda», que vuelve a todas', async () => {
    await renderList();

    await type('xyz');

    expect(screen.queryAllByTestId(/^agency-card-ag-[a-z]+$/)).toHaveLength(0);
    expect(screen.getByRole('header', { name: 'Sin resultados' })).toBeOnTheScreen();
    expect(screen.getByText('No encontramos agencias con «xyz». Prueba con otro nombre o municipio.')).toBeOnTheScreen();
    // No es la pantalla de «no hay agencias»: el segmentado y el buscador siguen.
    expect(screen.queryByText('Aún no hay agencias')).toBeNull();
    expect(screen.getByTestId('agencies-sort')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Limpiar búsqueda' }));
    expect(field().props.value).toBe('');
    expect(namesOnScreen()).toHaveLength(4);
  });

  test('escribir no re-escalona la lista (la misma tarjeta sigue montada) y la deja arriba sin animar', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo');
    await renderList();
    const before = screen.getByTestId(`agencies-list-item-${cafe.id}`);
    scrollTo.mockClear();

    await type('caf');

    expect(screen.getByTestId(`agencies-list-item-${cafe.id}`)).toBe(before);
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false });
  });

  test('teclado: arrastrar la lista lo cierra y una tarjeta se puede tocar con el teclado abierto', async () => {
    await renderList();
    const scroll = screen.getByTestId('agencies-scroll');

    expect(scroll.props.keyboardDismissMode).toBe('on-drag');
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
  });

  test('sin agencias no hay buscador (no hay nada que buscar)', async () => {
    await renderList([]);
    expect(screen.queryByLabelText('Buscar agencias')).toBeNull();
  });
});

describe('tarjeta', () => {
  test('`surface`, borde 1 `border`, radio 26; portada de 112 con «Verificada RNT» arriba a la derecha', async () => {
    await renderList();

    expect(styleOf(card(cafe))).toMatchObject({
      backgroundColor: lightPalette.surface,
      borderWidth: 1,
      borderColor: lightPalette.border,
      borderRadius: 26,
      overflow: 'hidden',
    });
    const cover = screen.getByTestId('agency-card-ag-cafe-cover');
    expect(styleOf(cover).height).toBe(112);
    expect(within(cover).getByTestId('agency-cover-photo').props.source).toEqual([{ uri: 'https://fotos.test/cafe.jpg' }]);
    const badge = within(cover).getByTestId('rnt-badge');
    expect(styleOf(badge)).toMatchObject({ position: 'absolute', top: 10, right: 10, backgroundColor: lightPalette.photoBadge });
    expect(within(badge).getByText('Verificada RNT')).toBeOnTheScreen();
  });

  test('sin portada: la menta con la tienda en vez de un hueco', async () => {
    await renderList();
    const cover = within(screen.getByTestId('agency-card-ag-oeste-cover'));
    expect(styleOf(cover.getByTestId('agency-cover-fallback')).backgroundColor).toBe(lightPalette.mint);
  });

  test('avatar de 52 con aro blanco de 3, subido 24 sobre la portada; las iniciales sin logo', async () => {
    await renderList();

    const ring = inCard(cafe).getByTestId('agency-card-ag-cafe-avatar');
    expect(styleOf(ring)).toMatchObject({ width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: lightPalette.surface, marginTop: -24 });
    expect(styleOf(within(ring).getByTestId('agency-avatar'))).toMatchObject({ width: 46, height: 46 });
    expect(within(ring).getByText('CM')).toBeOnTheScreen();
  });

  test('el avatar queda ENCIMA de la portada (orden de pintado o `zIndex`)', async () => {
    await renderList();

    const avatar = screen.getByTestId('agency-card-ag-cafe-avatar');
    const cover = screen.getByTestId('agency-card-ag-cafe-cover');
    expect(paintsAbove(avatar, cover)).toBe(true);
    // La foto de la portada (que llena su marco) tampoco lo tapa.
    expect(paintsAbove(avatar, within(cover).getByTestId('agency-cover-photo'))).toBe(true);
  });

  test('nombre 16/800 en una línea; «★ 4.7 (17)» 13/800 `ink`, ciudad y planes 13/600 `muted`', async () => {
    await renderList();

    expect(styleOf(inCard(cafe).getByText('Café y Montaña Tours'))).toMatchObject({ fontSize: 16, lineHeight: 21, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    expect(inCard(cafe).getByText('Café y Montaña Tours').props.numberOfLines).toBe(1);
    expect(styleOf(inCard(cafe).getByText('4.7 (17)'))).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.ink });
    expect(styleOf(inCard(cafe).getByText('Fredonia'))).toMatchObject({ fontSize: 13, lineHeight: 18, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
    expect(styleOf(inCard(cafe).getByText('3 planes'))).toMatchObject({ fontSize: 13, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
    const star = inCard(cafe).getByTestId('icon-star', { includeHiddenElements: true });
    expect(styleOf(star)).toMatchObject({ fontSize: 13, color: lightPalette.brand });
  });

  test('la meta se parte en otra línea si no cabe («Santa Fe de Antioquia»): `wrap`, 10 entre datos y 2 entre líneas', async () => {
    await renderList();

    const meta = inCard(oeste).getByTestId('agency-card-ag-oeste-meta');
    expect(styleOf(meta)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 2 });
    const city = inCard(oeste).getByText('Santa Fe de Antioquia');
    // Sin corte: el texto entero, que también puede partirse si ni solo cabe.
    expect(city.props.numberOfLines).toBeUndefined();
    expect(styleOf(city).flexShrink).toBe(1);
  });

  test('sin reseñas: «Nueva» (nunca 0.0)', async () => {
    await renderList();

    expect(inCard(eco).getByText('Nueva')).toBeOnTheScreen();
    expect(inCard(eco).queryByText(/0\.0/)).toBeNull();
  });

  test('es un botón con el resumen como nombre y abre `/agencia/{id}`', async () => {
    await renderList();

    const button = screen.getByRole('button', { name: 'Café y Montaña Tours, verificada RNT, puntaje 4.7 con 17 reseñas, Fredonia, 3 planes' });
    await fireEvent.press(button);
    expect(fakeRouter.push).toHaveBeenCalledWith('/agencia/ag-cafe');
  });
});

describe('lista', () => {
  test('16 a los lados, 2 arriba, 14 entre tarjetas y abajo la holgura de la barra flotante (112)', async () => {
    await renderList();

    expect(styleOf({ props: { style: screen.getByTestId('agencies-scroll').props.contentContainerStyle } })).toMatchObject({
      paddingLeft: 16,
      paddingTop: 2,
      paddingRight: 16,
      paddingBottom: 112,
    });
    expect(styleOf(screen.getByTestId('agencies-list'))).toMatchObject({ gap: 14 });
  });

  test('tirar para actualizar vuelve a pedir las agencias', async () => {
    const catalog = await renderList();
    const refreshControl = screen.getByTestId('agencies-scroll').props.refreshControl;
    await act(async () => refreshControl.props.onRefresh());
    expect(catalog.agencyQueries).toBe(2);
  });

  test('error: «Sin conexión» y «Reintentar» vuelve a cargar', async () => {
    const catalog = new FakeCatalogRepository({ publicAgencies: ALL });
    catalog.failure = new Error('sin red');
    await renderList(ALL, { catalog });

    expect(screen.getByRole('header', { name: 'Sin conexión' })).toBeOnTheScreen();
    catalog.failure = null;
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    await settleScreen();
    expect(screen.getByText('Café y Montaña Tours')).toBeOnTheScreen();
  });

  test('vacía: «Aún no hay agencias» y sin segmentado', async () => {
    await renderList([]);

    expect(screen.getByRole('header', { name: 'Aún no hay agencias' })).toBeOnTheScreen();
    expect(screen.queryByTestId('agencies-sort')).toBeNull();
  });

  test('en pantallas anchas (> 640) las tarjetas van en columnas', async () => {
    await setWindowSize(1000, 900);
    await renderList();

    expect(within(screen.getByTestId('agencies-list')).getByTestId('grid')).toBeOnTheScreen();
  });

  test('en oscuro: fondo, tarjeta y aro con la paleta oscura', async () => {
    await renderList(ALL, { mode: 'dark' });

    expect(styleOf(screen.getByTestId('screen-AgenciesView')).backgroundColor).toBe(darkPalette.background);
    expect(styleOf(card(cafe))).toMatchObject({ backgroundColor: darkPalette.surface, borderColor: darkPalette.border });
    expect(styleOf(screen.getByTestId('agency-card-ag-cafe-avatar')).borderColor).toBe(darkPalette.surface);
  });
});
