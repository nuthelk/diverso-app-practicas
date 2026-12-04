import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ExperienceCategory, localDate, Plan, PlanDate, PlanStatus, type PlanData } from '@/core';
import { PlanComparator } from '@/features/catalog/components/PlanComparator';
import { setPlansToCompare, forgetPlansToCompare } from '@/features/catalog/plans-to-compare';
import { ComparatorView } from '@/features/catalog/views/ComparatorView';
import { takePlanPreview } from '@/features/plan/plan-preview';
import { rememberOrigin, takeOrigin } from '@/features/plan/plan-transition';
import { darkPalette, lightPalette } from '@/ui/theme';

import { FakeCatalogRepository } from '../../../support/fake-catalog-repository';
import { BUCKET_CARD_PHOTO, BUCKET_PHOTO } from '../../../support/plan-photo-urls';
import { testDependencies } from '../../../support/test-dependencies';
import { resetFakeRouter, fakeRouter } from '../../../support/fake-expo-router';
import { setWindowSize, renderScreen, restoreWindowSize } from '../../../support/render-screen';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * Comparador (`FinalComparar`, T11): en celulares angostos la comparación no aplasta las columnas
 * (se desliza y el precio no se parte), en pantallas anchas las reparte, marca el más barato,
 * recalcula el total con «¿Cuántos viajan?» (entre 1 y el mínimo de cupos), y la pantalla de
 * `/comparar` carga por ids. Port de `comparador_layout_test.dart`, el widget de
 * `comparison_test.dart` y los estados de `comparator_loader.dart`, con los textos y el diseño Niebla.
 */

const plan = (id: string, price: number, title = `Plan ${id} con un nombre bastante largo`, overrides: Partial<PlanData> = {}) =>
  new Plan({
    id,
    agencyId: 'ag',
    title,
    destination: 'Santa Fe de Antioquia',
    category: ExperienceCategory.culture,
    priceCop: price,
    status: PlanStatus.published,
    ...overrides,
  });

const threePlans = () => [plan('1', 189000), plan('2', 178000), plan('3', 179000)];

async function renderTable(width: number, plans = threePlans()) {
  await setWindowSize(width, 1600);
  await renderScreen(<PlanComparator plans={plans} />);
}

const styleOf = (el: { props: Record<string, unknown> }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const widthOf = (el: { props: Record<string, unknown> }) => styleOf(el).width as number;

beforeEach(() => {
  resetFakeRouter();
  forgetPlansToCompare();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(async () => {
  await restoreWindowSize();
  jest.restoreAllMocks();
});

describe('tabla (comparador_layout_test)', () => {
  test('320 px y 3 planes: precio en una sola línea, columnas legibles y tabla deslizable', async () => {
    await renderTable(320);

    expect(screen.getByTestId('scrollable-table')).toBeOnTheScreen();
    expect(screen.getByText('Desliza la tabla para ver todos los planes')).toBeOnTheScreen();

    // El precio no se parte: una sola línea y, si no cabe, se achica.
    const price = screen.getAllByText('$ 178.000')[0]!;
    expect(price.props.numberOfLines).toBe(1);
    expect(price.props.adjustsFontSizeToFit).toBe(true);

    // Cada columna de plan conserva un ancho legible.
    expect(widthOf(screen.getAllByTestId('column-0')[0]!)).toBeGreaterThanOrEqual(110);
  });

  test('pantalla ancha: las columnas se reparten el ancho, sin quedar angostas', async () => {
    await renderTable(900);

    expect(screen.queryByTestId('scrollable-table')).toBeNull();
    expect(widthOf(screen.getAllByTestId('column-0')[0]!)).toBeGreaterThan(200);
  });

  test('el más barato se marca en su columna y cada plan tiene su botón «Ver plan»', async () => {
    await renderTable(900);

    expect(screen.getAllByText('Mejor precio')).toHaveLength(1);
    // El sello está en la cabecera de la columna del plan 2 (el más barato).
    const header2 = screen.getAllByTestId('column-1')[0]!;
    expect(within(header2).getByText('Mejor precio')).toBeOnTheScreen();
    expect(within(header2).getByText('Plan 2 con un nombre bastante largo')).toBeOnTheScreen();
    expect(screen.getAllByText('Ver plan')).toHaveLength(3);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver plan Plan 3 con un nombre bastante largo' }));
    expect(fakeRouter.push).toHaveBeenCalledWith('/plan/3');
  });

  test('con empate de precio se marcan todas las columnas más baratas', async () => {
    await renderTable(900, [plan('1', 100000), plan('2', 100000), plan('3', 120000)]);
    expect(screen.getAllByText('Mejor precio')).toHaveLength(2);
  });
});

describe('control de viajeros (comparison_test)', () => {
  test('el comparador recalcula el total con el control de viajeros', async () => {
    await renderTable(900, [plan('1', 100000), plan('2', 200000)]);

    expect(screen.getByText('¿Cuántos viajan?')).toBeOnTheScreen();
    expect(screen.getByText('Total para 2 personas')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Agregar una persona' }));
    expect(screen.getByText('Total para 3 personas')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Quitar una persona' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar una persona' }));
    expect(screen.getByText('Total para 1 persona')).toBeOnTheScreen();

    // En 1 el botón «−» queda deshabilitado: no baja de 1.
    expect(screen.getByRole('button', { name: 'Quitar una persona' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar una persona' }));
    expect(screen.getByText('Total para 1 persona')).toBeOnTheScreen();
  });

  test('«¿Cuántos viajan?» no pasa del mínimo de cupos de los planes comparados (T11)', async () => {
    let seq = 0;
    const spots = (n: number) => [new PlanDate({ id: `d${++seq}`, planId: 'p', date: localDate(2099, 1, 10), totalSpots: 30, availableSpots: n })];
    await renderTable(900, [plan('1', 100000, 'Uno', { dates: spots(6) }), plan('2', 200000, 'Dos', { dates: spots(3) })]);

    const add = () => screen.getByRole('button', { name: 'Agregar una persona' });
    await fireEvent.press(add());
    expect(screen.getByText('Total para 3 personas')).toBeOnTheScreen();
    expect(add()).toBeDisabled();

    await fireEvent.press(add());
    expect(screen.getByText('Total para 3 personas')).toBeOnTheScreen();
    expect(screen.getByText('$ 600.000')).toBeOnTheScreen();
  });

  test('con menos de 2 planes avisa que no hay nada para comparar', async () => {
    await renderTable(400, [plan('1', 100000)]);
    expect(screen.getByText('Nada para comparar')).toBeOnTheScreen();
    expect(screen.getByText('Selecciona dos o tres planes en el catálogo con el ícono de comparar.')).toBeOnTheScreen();
  });
});

describe('pantalla /comparar (comparator_loader)', () => {
  async function renderComparator(ids: string[], catalog: FakeCatalogRepository) {
    await setWindowSize(600, 1000);
    await renderScreen(<ComparatorView ids={ids} />, { dependencies: testDependencies({ catalog }) });
  }
  const catalogWithPlans = () => new FakeCatalogRepository({ details: { a: plan('a', 100000), b: plan('b', 120000) } });

  test('carga los planes por id y muestra la tabla bajo «Comparar planes»', async () => {
    const catalog = catalogWithPlans();
    await renderComparator(['b', 'a'], catalog);

    expect(screen.getByText('Comparar planes')).toBeOnTheScreen();
    expect(catalog.requestedPlanIds).toEqual(['b', 'a']);
    expect(screen.getByText('Elige con toda la información')).toBeOnTheScreen();
  });

  test('si el catálogo dejó los mismos planes (mismo orden) no consulta', async () => {
    const catalog = catalogWithPlans();
    setPlansToCompare([plan('a', 1), plan('b', 2)]);
    await renderComparator(['a', 'b'], catalog);

    expect(catalog.requestedPlanIds).toEqual([]);
    expect(screen.getByText('Elige con toda la información')).toBeOnTheScreen();
  });

  test('error: «No pudimos cargar la comparación», «Reintentar» se recupera e «Ir al catálogo» va al inicio', async () => {
    const catalog = catalogWithPlans();
    catalog.failure = new Error('sin red');
    await renderComparator(['a', 'b'], catalog);

    expect(screen.getByText('No pudimos cargar la comparación')).toBeOnTheScreen();
    expect(screen.getByText('No pudimos cargar los planes. Revisa tu conexión e intenta de nuevo.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Ir al catálogo'));
    expect(fakeRouter.replace).toHaveBeenCalledWith('/');

    catalog.failure = null;
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(screen.getByText('Elige con toda la información')).toBeOnTheScreen();
  });

  test('«Volver» sin historial lleva al catálogo', async () => {
    await renderComparator([], catalogWithPlans());
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace).toHaveBeenCalledWith('/');
  });
});

describe('diseño FinalComparar (T11)', () => {
  const twoPlans = () => [
    plan('1', 399000, 'Parapente premium 20 minutos + video', {
      includesTransport: true,
      cancellationPolicy: 'Gratuita hasta 24 horas antes',
    }),
    plan('2', 389000, 'Guatapé Premium con vuelo panorámico', { includesTransport: true, includesFood: true }),
  ];
  const cell = (row: string, i: number) => screen.getByTestId(`comparison-${row}-${i}`);
  const valueOf = (row: string, i: number) => within(cell(row, i)).getByText(/.+/);

  test('título «Elige con toda la información» (21/800) y «Precio final por persona, sin cargos ocultos.»', async () => {
    await renderTable(390, twoPlans());

    const title = screen.getByRole('header', { name: 'Elige con toda la información' });
    expect(styleOf(title)).toMatchObject({ fontSize: 21, lineHeight: 27, fontFamily: 'Manrope_800ExtraBold' });
    expect(styleOf(screen.getByText('Precio final por persona, sin cargos ocultos.'))).toMatchObject({
      fontSize: 14,
      fontFamily: 'Manrope_600SemiBold',
      color: lightPalette.muted,
    });
  });

  test('«¿Cuántos viajan?» en una tarjeta blanca de radio 22 con el contador − / +', async () => {
    await renderTable(390, twoPlans());

    const card = screen.getByTestId('travelers-card');
    expect(styleOf(card)).toMatchObject({ backgroundColor: lightPalette.surface, borderRadius: 22, borderWidth: 1 });
    expect(within(card).getByText('¿Cuántos viajan?')).toBeOnTheScreen();
    expect(within(card).getByRole('button', { name: 'Quitar una persona' })).toBeOnTheScreen();
    expect(within(card).getByText('2')).toBeOnTheScreen();
  });

  test('cabeceras: foto y título; la del mejor precio con borde de la marca y la insignia «Mejor precio»', async () => {
    await renderTable(390, twoPlans());

    const other = screen.getByTestId('column-0');
    const best = screen.getByTestId('column-1');
    expect(styleOf(other)).toMatchObject({ borderWidth: 1, borderColor: lightPalette.border, borderRadius: 22 });
    expect(styleOf(best)).toMatchObject({ borderWidth: 2, borderColor: lightPalette.brand });
    expect(within(other).queryByText('Mejor precio')).toBeNull();
    const badge = within(best).getByText('Mejor precio');
    expect(styleOf(badge)).toMatchObject({ color: lightPalette.onBrand, fontSize: 11 });
    expect(within(best).getByText('Guatapé Premium con vuelo panorámico')).toBeOnTheScreen();
    expect(within(other).getByTestId('plan-photo-fallback', { includeHiddenElements: true })).toBeTruthy();
  });

  test('filas con su etiqueta arriba; la columna del mejor precio va en `selectedTint`', async () => {
    await renderTable(390, twoPlans());

    for (const label of ['Precio final por persona', 'Total para 2 personas', 'Duración', 'Destino', 'Calificación', 'Transporte', 'Comida', 'Hospedaje', 'Próximos cupos', 'Cancelación']) {
      expect(screen.getByText(label)).toBeOnTheScreen();
    }
    for (const row of ['price', 'total', 'duration', 'cancellation']) {
      expect(styleOf(cell(row, 1)).backgroundColor).toBe(lightPalette.selectedTint);
      expect(styleOf(cell(row, 0)).backgroundColor).toBeUndefined();
    }
  });

  test('precios en 800: el total del mejor precio en la marca; «✓ Incluido» en la marca y «—» apagado', async () => {
    await renderTable(390, twoPlans());

    expect(valueOf('price', 0)).toHaveTextContent('$ 399.000');
    expect(styleOf(valueOf('price', 1))).toMatchObject({ color: lightPalette.ink, fontFamily: 'Manrope_800ExtraBold' });
    expect(valueOf('total', 1)).toHaveTextContent('$ 778.000');
    expect(styleOf(valueOf('total', 1))).toMatchObject({ color: lightPalette.brand, fontFamily: 'Manrope_800ExtraBold' });
    expect(styleOf(valueOf('total', 0)).color).toBe(lightPalette.ink);

    expect(valueOf('food', 1)).toHaveTextContent('✓ Incluido');
    expect(styleOf(valueOf('food', 1)).color).toBe(lightPalette.brand);
    expect(valueOf('food', 0)).toHaveTextContent('—');
    expect(styleOf(valueOf('food', 0)).color).toBe(lightPalette.muted);
    expect(styleOf(valueOf('cancellation', 0))).toMatchObject({ fontFamily: 'Manrope_600SemiBold' });
  });

  test('«Ver plan»: el del mejor precio es el botón de la marca y los demás contorneados; con empate, los dos', async () => {
    await renderTable(390, twoPlans());
    const button = (title: string) => screen.getByRole('button', { name: `Ver plan ${title}` });

    expect(styleOf(button('Guatapé Premium con vuelo panorámico'))).toMatchObject({ backgroundColor: lightPalette.brand, minHeight: 48 });
    expect(styleOf(button('Parapente premium 20 minutos + video'))).toMatchObject({ borderColor: lightPalette.outline, borderWidth: 1.5 });

    await renderTable(390, [plan('a', 100000, 'A'), plan('b', 100000, 'B')]);
    expect(styleOf(button('A')).backgroundColor).toBe(lightPalette.brand);
    expect(styleOf(button('B')).backgroundColor).toBe(lightPalette.brand);
  });

  test('«Ver plan» abre la ficha sin origen (entra con la animación por defecto, T10) pero con el plan (se pinta de una, L28)', async () => {
    await renderTable(390, twoPlans());
    rememberOrigin({ planId: '1', rect: { x: 0, y: 0, width: 100, height: 100 }, photo: null });
    const opened = new Map<string, string | undefined>();
    fakeRouter.push.mockImplementation(() => {
      opened.set('preview', takePlanPreview('1')?.title);
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Ver plan Parapente premium 20 minutos + video' }));

    expect(fakeRouter.push).toHaveBeenCalledWith('/plan/1');
    expect(takeOrigin('1')).toBeNull();
    expect(opened.get('preview')).toBe('Parapente premium 20 minutos + video');
  });

  test('a 390 con 2 planes las columnas se reparten el ancho sin deslizar (10 entre columnas)', async () => {
    await renderTable(390, twoPlans());

    expect(screen.queryByTestId('scrollable-table')).toBeNull();
    expect(widthOf(screen.getByTestId('column-0'))).toBe((390 - 32 - 10) / 2);
  });

  test('a 360 con 3 planes tampoco desliza (columnas de más de 100)', async () => {
    await renderTable(360, threePlans());
    expect(screen.queryByTestId('scrollable-table')).toBeNull();
  });

  test('en oscuro las tarjetas y la columna elegida salen de la paleta oscura', async () => {
    await setWindowSize(390, 1600);
    await renderScreen(<PlanComparator plans={twoPlans()} />, { mode: 'dark' });

    expect(styleOf(screen.getByTestId('column-0')).backgroundColor).toBe(darkPalette.surface);
    expect(styleOf(screen.getByTestId('travelers-card')).backgroundColor).toBe(darkPalette.surface);
    expect(styleOf(cell('price', 1)).backgroundColor).toBe(darkPalette.selectedTint);
    expect(styleOf(valueOf('total', 1)).color).toBe(darkPalette.brand);
  });
});

describe('copia de la foto de las cabeceras', () => {
  const withPhoto = () => [plan('1', 399000, 'A', { photos: [BUCKET_PHOTO] }), plan('2', 389000, 'B', { photos: [BUCKET_PHOTO] })];
  const headerPhoto = () => within(screen.getByTestId('column-0')).getByTestId('plan-photo-image', { includeHiddenElements: true });

  test('en un celular (columnas de hasta 240) bajan la copia liviana', async () => {
    await renderTable(390, withPhoto());
    expect(headerPhoto().props.source).toEqual([{ uri: BUCKET_CARD_PHOTO }]);
  });

  test('en una tableta (columnas más anchas) bajan la principal', async () => {
    await renderTable(900, withPhoto());
    expect(headerPhoto().props.source).toEqual([{ uri: BUCKET_PHOTO }]);
  });
});
