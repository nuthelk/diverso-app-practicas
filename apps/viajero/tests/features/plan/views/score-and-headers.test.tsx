import { screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { AgencySummary, ExperienceCategory, Plan, PlanStatus } from '@/core';
import { AgencyView } from '@/features/agencies/views/AgencyView';
import { AgenciesView } from '@/features/agencies/views/AgenciesView';
import { PlanCard } from '@/features/catalog/components/PlanCard';
import { CatalogView } from '@/features/catalog/views/CatalogView';
import { PlanDetailView } from '@/features/plan/views/PlanDetailView';
import { darkPalette } from '@/ui/theme';

import { FakeCatalogRepository, FakeReviews } from '../../../support/fake-catalog-repository';
import { testDependencies } from '../../../support/test-dependencies';
import { resetFakeRouter } from '../../../support/fake-expo-router';
import { setWindowSize, renderScreen, restoreWindowSize } from '../../../support/render-screen';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * Lo que de `puntaje_nueva_test.dart` y `cabeceras_test.dart` toca las pantallas de T5: la
 * tarjeta y la ficha dicen «Nueva» sin 0.0; Agencias (Niebla, T15) lleva el título fijo arriba, fuera
 * de la lista. Ni la ficha (T9) ni la página de la agencia (T15) usan ya la cabecera colapsable: la
 * hoja monta la foto y «Volver» flota encima.
 */

const plan = ({ reviews = 0, rating = 0 }: { reviews?: number; rating?: number } = {}) =>
  new Plan({
    id: 'plan-1',
    agencyId: 'ag-rutas',
    title: 'Plan número 1',
    destination: 'Guatapé',
    category: ExperienceCategory.adventure,
    priceCop: 150000,
    status: PlanStatus.published,
    reviewsCount: reviews,
    averageRating: rating,
  });

const agency = new AgencySummary({ id: 'ag-rutas', name: 'Rutas de Antioquia Cultural', city: 'Medellín', planCount: 1 });

function planDependencies(p = plan()) {
  const catalog = new FakeCatalogRepository({
    plans: [p],
    details: { 'plan-1': p },
    publicAgencies: [agency],
    plansByAgency: { 'ag-rutas': [p] },
  });
  return testDependencies({ catalog, reviews: new FakeReviews() as never });
}

beforeEach(async () => {
  resetFakeRouter();
  await setWindowSize(600, 1000);
});
afterEach(restoreWindowSize);

describe('tarjeta del catálogo', () => {
  test('sin reseñas dice «Nueva», sin estrella ni 0.0', async () => {
    await renderScreen(<PlanCard plan={plan()} />);
    expect(screen.getByText('Nueva')).toBeOnTheScreen();
    expect(screen.queryByText('0.0')).toBeNull();
    expect(screen.queryAllByTestId('icon-star_rounded', { includeHiddenElements: true })).toHaveLength(0);
  });

  test('PRESERVE: con reseñas sigue mostrando ★ 4.5 y la cantidad', async () => {
    await renderScreen(<PlanCard plan={plan({ reviews: 3, rating: 4.5 })} />);
    expect(screen.getByText('4.5')).toBeOnTheScreen();
    expect(screen.getByText('(3)')).toBeOnTheScreen();
    expect(screen.queryAllByTestId('icon-star_rounded', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.queryByText('Nueva')).toBeNull();
  });
});

describe('ficha del plan', () => {
  test('sin reseñas dice «Nueva» y no habla de reseñas verificadas', async () => {
    await renderScreen(<PlanDetailView planId="plan-1" />, { dependencies: planDependencies() });
    expect(screen.getByText('Nueva')).toBeOnTheScreen();
    expect(screen.queryByText('0.0')).toBeNull();
    expect(screen.queryByText(/reseñas verificadas/)).toBeNull();
  });

  test('PRESERVE: con reseñas muestra el puntaje y «n reseñas verificadas»', async () => {
    await renderScreen(<PlanDetailView planId="plan-1" />, { dependencies: planDependencies(plan({ reviews: 2, rating: 4.0 })) });
    expect(screen.getByText('4.0')).toBeOnTheScreen();
    expect(screen.getByText(/2 reseñas verificadas/)).toBeOnTheScreen();
    expect(screen.queryByText('Nueva')).toBeNull();
  });
});

describe('Explorar (Niebla): la cabecera scrollea como en el mockup, pero nada pasa bajo la barra de estado', () => {
  test('el título es el encabezado grande de la pantalla y un velo fijo tapa la barra de estado', async () => {
    await renderScreen(<CatalogView />, { dependencies: planDependencies() });

    const title = within(screen.getByTestId('catalog-scroll')).getByRole('header', { name: 'Descubre Antioquia' });
    const s = StyleSheet.flatten(title.props.style);
    expect(s.fontSize).toBeGreaterThanOrEqual(24);
    expect(s.fontFamily).toBe('Manrope_800ExtraBold');
    // Fuera del scroll y encima de él: lo que sube no se ve bajo los íconos del sistema.
    const backdrop = screen.getByTestId('status-bar-backdrop', { includeHiddenElements: true });
    expect(within(screen.getByTestId('catalog-scroll')).queryByTestId('status-bar-backdrop', { includeHiddenElements: true })).toBeNull();
    expect(StyleSheet.flatten(backdrop.props.style)).toMatchObject({ position: 'absolute', top: 0 });
  });
});

describe('Agencias (Niebla): el título y el segmentado quedan fijos arriba, fuera de la lista', () => {
  test('el título es el encabezado grande de la pantalla y no scrollea con las tarjetas', async () => {
    await renderScreen(<AgenciesView />, { dependencies: planDependencies() });

    const title = within(screen.getByTestId('agencies-header')).getByRole('header', { name: 'Agencias' });
    expect(within(screen.getByTestId('agencies-scroll')).queryByText('Agencias')).toBeNull();
    const s = StyleSheet.flatten(title.props.style);
    expect(s.fontSize).toBeGreaterThanOrEqual(24);
    expect(s.fontFamily).toBe('Manrope_800ExtraBold');
  });

  test('en tema oscuro el título y el fondo también se leen', async () => {
    await renderScreen(<AgenciesView />, { dependencies: planDependencies(), mode: 'dark' });

    expect(StyleSheet.flatten(screen.getByRole('header', { name: 'Agencias' }).props.style).color).toBe(darkPalette.ink);
    expect(StyleSheet.flatten(screen.getByTestId('screen-AgenciesView').props.style).backgroundColor).toBe(darkPalette.background);
  });
});

describe('cabecera colapsable', () => {
  test('detalle del plan (Niebla): sin cabecera colapsable; el título encabeza la hoja y «Volver» flota sobre la foto', async () => {
    await renderScreen(<PlanDetailView planId="plan-1" />, { dependencies: planDependencies() });

    expect(screen.queryByTestId('header-scroll')).toBeNull();
    expect(screen.queryByTestId('header-title')).toBeNull();
    expect(within(screen.getByTestId('plan-detail-scroll')).getByRole('header', { name: 'Plan número 1' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
  });

  test('página de la agencia (Niebla): sin cabecera colapsable; el nombre encabeza la hoja y «Volver» flota sobre la portada', async () => {
    await renderScreen(<AgencyView agencyId="ag-rutas" />, { dependencies: planDependencies() });

    expect(screen.queryByTestId('header-scroll')).toBeNull();
    expect(screen.queryByTestId('header-title')).toBeNull();
    expect(within(screen.getByTestId('agency-scroll')).getByRole('header', { name: agency.name })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
  });
});
