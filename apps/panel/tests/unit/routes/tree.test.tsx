import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RouteObject } from 'react-router';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { act, cleanup, render, screen } from '@testing-library/react';
import { propsOf } from '@tests/page-spy';

// Cada página se reemplaza por un espía que muestra sus props; así se ve qué página dibuja cada URL y con qué datos.
vi.mock('@/features/auth/pages/LoginPage', async () => (await import('@tests/page-spy')).pageSpy('auth/pages/LoginPage'));
vi.mock('@/features/auth/pages/StarterPage', async () => (await import('@tests/page-spy')).pageSpy('auth/pages/StarterPage'));
vi.mock('@/features/legal/pages/AcceptDocumentsPage', async () => (await import('@tests/page-spy')).pageSpy('legal/pages/AcceptDocumentsPage'));
vi.mock('@/features/legal/pages/LegalPage', async () => (await import('@tests/page-spy')).pageSpy('legal/pages/LegalPage'));
vi.mock('@/features/admin/pages/AdminAgenciasPage', async () => (await import('@tests/page-spy')).pageSpy('admin/pages/AdminAgenciasPage'));
vi.mock('@/features/admin/pages/AdminDispersionesPage', async () => (await import('@tests/page-spy')).pageSpy('admin/pages/AdminDispersionesPage'));
vi.mock('@/features/agencies/pages/OnboardingPage', async () => (await import('@tests/page-spy')).pageSpy('agencies/pages/OnboardingPage'));
vi.mock('@/features/agencies/pages/AgencyProfilePage', async () => (await import('@tests/page-spy')).pageSpy('agencies/pages/AgencyProfilePage'));
vi.mock('@/features/reviews/pages/ReviewsPage', async () => (await import('@tests/page-spy')).pageSpy('reviews/pages/ReviewsPage'));
vi.mock('@/features/overview/pages/OverviewPage', async () => (await import('@tests/page-spy')).pageSpy('overview/pages/OverviewPage'));
vi.mock('@/features/planes/pages/PlanesPage', async () => (await import('@tests/page-spy')).pageSpy('planes/pages/PlanesPage'));
vi.mock('@/features/planes/pages/PlanFormPage', async () => (await import('@tests/page-spy')).pageSpy('planes/pages/PlanFormPage'));
vi.mock('@/features/sales/pages/SalesPage', async () => (await import('@tests/page-spy')).pageSpy('sales/pages/SalesPage'));
vi.mock('@/features/liquidaciones/pages/LiquidacionesPage', async () => (await import('@tests/page-spy')).pageSpy('liquidaciones/pages/LiquidacionesPage'));
vi.mock('@/features/liquidaciones/pages/LiquidacionDetallePage', async () => (await import('@tests/page-spy')).pageSpy('liquidaciones/pages/LiquidacionDetallePage'));
vi.mock('@/features/liquidaciones/pages/CuentaDispersionPage', async () => (await import('@tests/page-spy')).pageSpy('liquidaciones/pages/CuentaDispersionPage'));
vi.mock('@/features/agencies/components/Shell', async () => (await import('@tests/page-spy')).pageSpy('agencies/components/Shell'));
// Con sesión lista y sin usuario; el guard se apaga aquí (se prueba en RootLayout.test): solo interesa qué dibuja cada URL.
vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth());
vi.mock('@/features/auth/model/session', () => ({ sessionRedirect: () => null }));

import { routes } from '@/app/router';
import PanelLayout from '@/app/layouts/PanelLayout';

afterEach(cleanup);

/** Todas las rutas del árbol con su patrón completo, y si van dentro del Shell (el grupo `(panel)` de SvelteKit). */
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
  '/starter': { page: 'auth/pages/StarterPage', panel: false },
  '/consentimiento': { page: 'legal/pages/AcceptDocumentsPage', panel: false },
  '/legal/:doc?': { page: 'legal/pages/LegalPage', panel: false },
  '/admin': { page: 'admin/pages/AdminAgenciasPage', panel: false },
  '/admin/dispersiones': { page: 'admin/pages/AdminDispersionesPage', panel: false },
  '/onboarding': { page: 'agencies/pages/OnboardingPage', panel: true },
  '/perfil': { page: 'agencies/pages/AgencyProfilePage', panel: true },
  '/resenas': { page: 'reviews/pages/ReviewsPage', panel: true },
  '/dashboard': { page: 'overview/pages/OverviewPage', panel: true },
  '/planes': { page: 'planes/pages/PlanesPage', panel: true },
  '/planes/nuevo': { page: 'planes/pages/PlanFormPage', panel: true },
  '/planes/editar/:id?': { page: 'planes/pages/PlanFormPage', panel: true },
  '/ventas': { page: 'sales/pages/SalesPage', panel: true },
  '/liquidaciones': { page: 'liquidaciones/pages/LiquidacionesPage', panel: true },
  '/liquidaciones/:id': { page: 'liquidaciones/pages/LiquidacionDetallePage', panel: true },
  '/cuenta-dispersiones': { page: 'liquidaciones/pages/CuentaDispersionPage', panel: true },
};

/** Una URL concreta para cada patrón (los parámetros con un valor de ejemplo). */
const url = (pattern: string) => pattern.replace(':doc?', 'privacidad').replace(':id?', 'p-1').replace(':id', 'liq-1');

describe('árbol de rutas', () => {
  it('tiene exactamente las rutas de antes de la migración (las de SvelteKit), más / → /starter y el 404', () => {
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
    const insideShell = !!document.querySelector(`[data-envoltorio="${SHELL_SPY}"] [data-pagina="${page}"]`);
    expect(insideShell).toBe(panel);
  });

  it('editar pasa el id como planId y el detalle como id', async () => {
    await openAt('/planes/editar/p-1');
    expect(propsOf('planes/pages/PlanFormPage')).toEqual({ planId: 'p-1' });
    cleanup();
    await openAt('/planes/editar');
    expect(propsOf('planes/pages/PlanFormPage')).toEqual({});
    cleanup();
    await openAt('/planes/nuevo');
    expect(propsOf('planes/pages/PlanFormPage')).toEqual({});
    cleanup();
    await openAt('/liquidaciones/liq-1');
    expect(propsOf('liquidaciones/pages/LiquidacionDetallePage')).toEqual({ id: 'liq-1' });
  });

  it('legal pasa el documento como doc; sin documento, doc vacío', async () => {
    await openAt('/legal/privacidad');
    expect(propsOf('legal/pages/LegalPage')).toEqual({ doc: 'privacidad' });
    cleanup();
    await openAt('/legal');
    expect(propsOf('legal/pages/LegalPage')).toEqual({ doc: '' });
  });

  it.each(['/no-existe', '/planes/editar/p-1/otra', '/legal/privacidad/extra'])('%s no existe: 404 dentro del layout raíz', async (u) => {
    await openAt(u);
    expect(screen.getByRole('heading', { level: 1, name: 'No encontramos esta página' })).toBeTruthy();
    expect(document.querySelector('[data-pagina]')).toBeNull();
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
