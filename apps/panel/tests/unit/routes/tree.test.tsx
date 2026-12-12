import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RouteObject } from 'react-router';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { act, cleanup, render, screen } from '@testing-library/react';
import { propsOf } from '@tests/page-spy';

// Cada página se reemplaza por un espía que muestra sus props; así se ve qué página dibuja cada URL y con qué datos.
vi.mock('@/features/auth/pages/LoginPage', async () => (await import('@tests/page-spy')).pageSpy('auth/pages/LoginPage'));
vi.mock('@/features/auth/pages/SignUpPage', async () => (await import('@tests/page-spy')).pageSpy('auth/pages/SignUpPage'));
vi.mock('@/features/auth/pages/StarterPage', async () => (await import('@tests/page-spy')).pageSpy('auth/pages/StarterPage'));
vi.mock('@/features/legal/pages/AcceptDocumentsPage', async () => (await import('@tests/page-spy')).pageSpy('legal/pages/AcceptDocumentsPage'));
vi.mock('@/features/legal/pages/LegalPage', async () => (await import('@tests/page-spy')).pageSpy('legal/pages/LegalPage'));
vi.mock('@/features/admin/pages/AdminAgenciesPage', async () => (await import('@tests/page-spy')).pageSpy('admin/pages/AdminAgenciesPage'));
vi.mock('@/features/admin/pages/AdminPayoutsPage', async () => (await import('@tests/page-spy')).pageSpy('admin/pages/AdminPayoutsPage'));
vi.mock('@/features/agencies/pages/OnboardingPage', async () => (await import('@tests/page-spy')).pageSpy('agencies/pages/OnboardingPage'));
vi.mock('@/features/agencies/pages/AgencyProfilePage', async () => (await import('@tests/page-spy')).pageSpy('agencies/pages/AgencyProfilePage'));
vi.mock('@/features/reviews/pages/ReviewsPage', async () => (await import('@tests/page-spy')).pageSpy('reviews/pages/ReviewsPage'));
vi.mock('@/features/overview/pages/OverviewPage', async () => (await import('@tests/page-spy')).pageSpy('overview/pages/OverviewPage'));
vi.mock('@/features/plans/pages/PlansPage', async () => (await import('@tests/page-spy')).pageSpy('plans/pages/PlansPage'));
vi.mock('@/features/plans/pages/PlanFormPage', async () => (await import('@tests/page-spy')).pageSpy('plans/pages/PlanFormPage'));
vi.mock('@/features/plan-insights/pages/PlanInsightsPage', async () => (await import('@tests/page-spy')).pageSpy('plan-insights/pages/PlanInsightsPage'));
vi.mock('@/features/departures/pages/DeparturePage', async () => (await import('@tests/page-spy')).pageSpy('departures/pages/DeparturePage'));
vi.mock('@/features/sales/pages/SalesPage', async () => (await import('@tests/page-spy')).pageSpy('sales/pages/SalesPage'));
vi.mock('@/features/statistics/pages/StatisticsPage', async () => (await import('@tests/page-spy')).pageSpy('statistics/pages/StatisticsPage'));
vi.mock('@/features/settlements/pages/SettlementsPage', async () => (await import('@tests/page-spy')).pageSpy('settlements/pages/SettlementsPage'));
vi.mock('@/features/settlements/pages/SettlementDetailPage', async () => (await import('@tests/page-spy')).pageSpy('settlements/pages/SettlementDetailPage'));
vi.mock('@/features/settlements/pages/PayoutAccountPage', async () => (await import('@tests/page-spy')).pageSpy('settlements/pages/PayoutAccountPage'));
vi.mock('@/features/agencies/components/Shell', async () => (await import('@tests/page-spy')).pageSpy('agencies/components/Shell'));
// Con sesión lista y sin usuario; el guard se apaga aquí (se prueba en RootLayout.test): solo interesa qué dibuja cada URL.
vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth());
vi.mock('@/features/auth/model/session', () => ({ sessionRedirect: () => null }));

import { routes } from '@/app/router';
import { currentProfile } from '@/features/auth/model/auth';
import PanelLayout from '@/app/layouts/PanelLayout';
import FocusedLayout from '@/app/layouts/FocusedLayout';

// El PanelLayout real consulta el rol antes de dibujar el panel: aquí es una agencia.
beforeEach(() => vi.mocked(currentProfile).mockResolvedValue({ rol: 'agencia' }));
afterEach(cleanup);

/** Todas las rutas del árbol con su patrón completo, y si van dentro del Shell (el grupo sin `path` de `PanelLayout`). */
function flatten(list: RouteObject[], base = '', inPanel = false): { path: string; inPanel: boolean }[] {
  return list.flatMap((r) => {
    const path = r.index ? base || '/' : r.path ? `${base}/${r.path}` : base;
    const panel = inPanel || (r.element as { type?: unknown } | undefined)?.type === PanelLayout;
    const own = r.index || r.path ? [{ path, inPanel: panel }] : [];
    return [...own, ...flatten(r.children ?? [], path, panel)];
  });
}

const SHELL_SPY = 'agencies/components/Shell';

/** Dibuja el árbol real de rutas en `url` (sin `#`) y espera a que el router termine de cargar. */
async function openAt(url: string) {
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
  return router;
}

// Cada URL del panel, la página de features/ que dibuja (null: `/` solo redirige) y si va dentro del Shell.
const EXPECTED: Record<string, { page: string | null; panel: boolean }> = {
  '/': { page: null, panel: false },
  '/login': { page: 'auth/pages/LoginPage', panel: false },
  '/registro': { page: 'auth/pages/SignUpPage', panel: false },
  '/starter': { page: 'auth/pages/StarterPage', panel: false },
  '/consentimiento': { page: 'legal/pages/AcceptDocumentsPage', panel: false },
  '/legal/:doc?': { page: 'legal/pages/LegalPage', panel: false },
  '/admin': { page: 'admin/pages/AdminAgenciesPage', panel: false },
  '/admin/dispersiones': { page: 'admin/pages/AdminPayoutsPage', panel: false },
  // El registro de la agencia va sin el riel, en el layout enfocado (`FocusedLayout`).
  '/onboarding': { page: 'agencies/pages/OnboardingPage', panel: false },
  '/perfil': { page: 'agencies/pages/AgencyProfilePage', panel: true },
  '/resenas': { page: 'reviews/pages/ReviewsPage', panel: true },
  '/dashboard': { page: 'overview/pages/OverviewPage', panel: true },
  '/planes': { page: 'plans/pages/PlansPage', panel: true },
  '/planes/nuevo': { page: 'plans/pages/PlanFormPage', panel: true },
  '/planes/editar/:id?': { page: 'plans/pages/PlanFormPage', panel: true },
  '/planes/:id': { page: 'plan-insights/pages/PlanInsightsPage', panel: true },
  '/salidas/:id': { page: 'departures/pages/DeparturePage', panel: true },
  '/ventas': { page: 'sales/pages/SalesPage', panel: true },
  '/estadisticas': { page: 'statistics/pages/StatisticsPage', panel: true },
  '/liquidaciones': { page: 'settlements/pages/SettlementsPage', panel: true },
  '/liquidaciones/:id': { page: 'settlements/pages/SettlementDetailPage', panel: true },
  '/cuenta-dispersiones': { page: 'settlements/pages/PayoutAccountPage', panel: true },
};

/** Una URL concreta para cada patrón (los parámetros con un valor de ejemplo). */
const url = (pattern: string) => pattern.replace(':doc?', 'privacidad').replace(':id?', 'p-1').replace('/planes/:id', '/planes/p-1').replace(':id', 'liq-1');

describe('árbol de rutas', () => {
  it('tiene exactamente las rutas del panel: las de las secciones y las páginas públicas, más / → /starter, el 404 y Estadísticas', () => {
    const treePaths = flatten(routes).map((r) => r.path);
    expect(treePaths.filter((r) => r !== '/*').sort()).toEqual(Object.keys(EXPECTED).sort());
    expect(treePaths).toContain('/*');
  });

  it('las secciones de la agencia van dentro del Shell y las demás no', () => {
    const inPanel = Object.fromEntries(flatten(routes).map((r) => [r.path, r.inPanel]));
    for (const [pattern, { panel }] of Object.entries(EXPECTED)) expect(inPanel[pattern], pattern).toBe(panel);
  });

  it.each(Object.entries(EXPECTED).filter(([, e]) => e.page))('%s dibuja %s', async (pattern, { page, panel }) => {
    await openAt(url(pattern));
    expect(propsOf(page!), page!).not.toBeNull();
    const insideShell = !!document.querySelector(`[data-wrapper="${SHELL_SPY}"] [data-page="${page}"]`);
    expect(insideShell).toBe(panel);
  });

  it('editar pasa el id como planId y el detalle como id', async () => {
    await openAt('/planes/editar/p-1');
    expect(propsOf('plans/pages/PlanFormPage')).toEqual({ planId: 'p-1' });
    cleanup();
    await openAt('/planes/editar');
    expect(propsOf('plans/pages/PlanFormPage')).toEqual({});
    cleanup();
    await openAt('/planes/nuevo');
    expect(propsOf('plans/pages/PlanFormPage')).toEqual({});
    cleanup();
    await openAt('/liquidaciones/liq-1');
    expect(propsOf('settlements/pages/SettlementDetailPage')).toEqual({ id: 'liq-1' });
  });

  it('la página del plan recibe el id como planId, y «nuevo» sigue siendo el formulario, no un plan', async () => {
    await openAt('/planes/p-1');
    expect(propsOf('plan-insights/pages/PlanInsightsPage')).toEqual({ planId: 'p-1' });
    expect(propsOf('plans/pages/PlanFormPage')).toBeNull();
    cleanup();
    await openAt('/planes/nuevo');
    expect(propsOf('plans/pages/PlanFormPage')).toEqual({});
    expect(propsOf('plan-insights/pages/PlanInsightsPage')).toBeNull();
  });

  it('la página de la salida recibe el id de la fecha como planDateId', async () => {
    await openAt('/salidas/f-1');
    expect(propsOf('departures/pages/DeparturePage')).toEqual({ planDateId: 'f-1' });
  });

  it('legal pasa el documento como doc; sin documento, doc vacío', async () => {
    await openAt('/legal/privacidad');
    expect(propsOf('legal/pages/LegalPage')).toEqual({ doc: 'privacidad' });
    cleanup();
    await openAt('/legal');
    expect(propsOf('legal/pages/LegalPage')).toEqual({ doc: '' });
  });

  it.each(['/no-existe', '/planes/editar/p-1/otra', '/planes/p-1/otra', '/salidas', '/salidas/f-1/otra', '/legal/privacidad/extra'])('%s no existe: 404 dentro del layout raíz', async (u) => {
    await openAt(u);
    expect(screen.getByRole('heading', { level: 1, name: 'No encontramos esta página' })).toBeTruthy();
    expect(document.querySelector('[data-page]')).toBeNull();
  });

  it.each(['/legal/terminos', '/legal/Privacidad', '/legal/constructor', '/legal/__proto__'])(
    'un documento legal que no existe (%s) es 404, como el matcher [[doc=doc]] de Kit',
    async (u) => {
      await openAt(u);
      expect(screen.getByRole('heading', { level: 1, name: 'No encontramos esta página' })).toBeTruthy();
      expect(propsOf('legal/pages/LegalPage')).toBeNull();
    },
  );
});

describe('layout enfocado', () => {
  /** El padre directo de la ruta con ese `path` en el árbol real. */
  function parentOf(list: RouteObject[], path: string, parent?: RouteObject): RouteObject | undefined {
    for (const route of list) {
      if (route.path === path) return parent;
      const found = parentOf(route.children ?? [], path, route);
      if (found) return found;
    }
    return undefined;
  }

  it('/onboarding cuelga de FocusedLayout, que aplica la guarda de acceso (no queda suelta sin layout)', () => {
    expect((parentOf(routes, 'onboarding')?.element as { type?: unknown } | undefined)?.type).toBe(FocusedLayout);
  });
});
