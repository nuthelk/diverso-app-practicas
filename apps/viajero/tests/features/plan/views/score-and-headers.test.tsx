import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { AgencySummary, ExperienceCategory, Plan, PlanStatus } from '@/core';
import { AgencyView } from '@/features/agencies/views/AgencyView';
import { AgenciesView } from '@/features/agencies/views/AgenciesView';
import { PlanCard } from '@/features/catalog/components/PlanCard';
import { CatalogView } from '@/features/catalog/views/CatalogView';
import { PlanDetailView } from '@/features/plan/views/PlanDetailView';
import { darkTheme } from '@/ui/theme';

import { FakeCatalogRepository, FakeReviews } from '../../../support/fake-catalog-repository';
import { testDependencies } from '../../../support/test-dependencies';
import { resetFakeRouter } from '../../../support/fake-expo-router';
import { setWindowSize, renderScreen, restoreWindowSize } from '../../../support/render-screen';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * Lo que de `puntaje_nueva_test.dart` y `cabeceras_test.dart` toca las pantallas de T5: la
 * tarjeta y la ficha dicen «Nueva» sin 0.0; Explorar y Agencias llevan el título en la barra (no
 * en el scroll); la agencia usa la cabecera colapsable (sin título con la foto a la vista, sólida
 * con título y «Volver» al colapsar). La ficha Niebla (T9) ya no: hoja sobre la foto fija.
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

async function scrollTo(y: number) {
  await act(async () => {
    fireEvent.scroll(screen.getByTestId('header-scroll'), {
      nativeEvent: {
        contentOffset: { x: 0, y },
        contentSize: { width: 600, height: 3000 },
        layoutMeasurement: { width: 600, height: 1000 },
      },
    });
  });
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

describe('páginas con el título en la barra superior', () => {
  const pages: [string, () => React.JSX.Element, string, string][] = [['Agencias', () => <AgenciesView />, 'Agencias', 'agencies-scroll']];
  for (const [name, view, title, scroll] of pages) {
    test(`${name}: el título no está dentro del scroll y usa el título de página grande`, async () => {
      await renderScreen(view(), { dependencies: planDependencies() });

      const bar = within(screen.getByTestId('top-bar'));
      const text = bar.getByText(title);
      expect(within(screen.getByTestId(scroll)).queryByText(title)).toBeNull();
      const s = StyleSheet.flatten(text.props.style);
      expect(s.fontSize).toBeGreaterThanOrEqual(24);
      expect(s.fontFamily).toBe('Manrope_800ExtraBold');
    });
  }

  test('en tema oscuro el título y la cabecera también se leen', async () => {
    await renderScreen(<AgenciesView />, { dependencies: planDependencies(), mode: 'dark' });

    const bar = screen.getByTestId('top-bar');
    expect(StyleSheet.flatten(within(bar).getByText('Agencias').props.style).color).toBe(darkTheme.colorScheme.onSurface);
    expect(StyleSheet.flatten(bar.props.style).backgroundColor).toBe(darkTheme.pageBackground);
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

  test('página de la agencia: sin nombre en la cabecera con la portada; al colapsar, sólida con nombre y «Volver»', async () => {
    await renderScreen(<AgencyView agencyId="ag-rutas" />, { dependencies: planDependencies() });

    expect(screen.queryByTestId('header-title')).toBeNull();
    expect(screen.getByText(agency.name)).toBeOnTheScreen();

    await scrollTo(2500);

    expect(screen.getByTestId('header-title')).toHaveTextContent(agency.name);
    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
    // El nombre de la cabecera va entre el botón de volver (64) y el borde derecho (20).
    expect(screen.getByTestId('header-title-box')).toHaveStyle({ left: 64, right: 20 });
  });
});
