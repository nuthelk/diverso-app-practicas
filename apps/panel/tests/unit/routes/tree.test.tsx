import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RouteObject } from 'react-router';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { act, cleanup, render, screen } from '@testing-library/react';
import { propsDe } from '@tests/pagina-espia';

// Cada página se reemplaza por un espía que muestra sus props; así se ve qué página dibuja cada URL y con qué datos.
vi.mock('@/features/auth/pages/LoginPage', async () => (await import('@tests/pagina-espia')).paginaEspia('auth/pages/LoginPage'));
vi.mock('@/features/auth/pages/StarterPage', async () => (await import('@tests/pagina-espia')).paginaEspia('auth/pages/StarterPage'));
vi.mock('@/features/legal/pages/AceptarDocumentosPage', async () => (await import('@tests/pagina-espia')).paginaEspia('legal/pages/AceptarDocumentosPage'));
vi.mock('@/features/legal/pages/LegalPage', async () => (await import('@tests/pagina-espia')).paginaEspia('legal/pages/LegalPage'));
vi.mock('@/features/admin/pages/AdminAgenciasPage', async () => (await import('@tests/pagina-espia')).paginaEspia('admin/pages/AdminAgenciasPage'));
vi.mock('@/features/admin/pages/AdminDispersionesPage', async () => (await import('@tests/pagina-espia')).paginaEspia('admin/pages/AdminDispersionesPage'));
vi.mock('@/features/agencias/pages/OnboardingPage', async () => (await import('@tests/pagina-espia')).paginaEspia('agencias/pages/OnboardingPage'));
vi.mock('@/features/agencias/pages/PerfilAgenciaPage', async () => (await import('@tests/pagina-espia')).paginaEspia('agencias/pages/PerfilAgenciaPage'));
vi.mock('@/features/resenas/pages/ResenasPage', async () => (await import('@tests/pagina-espia')).paginaEspia('resenas/pages/ResenasPage'));
vi.mock('@/features/resumen/pages/ResumenPage', async () => (await import('@tests/pagina-espia')).paginaEspia('resumen/pages/ResumenPage'));
vi.mock('@/features/planes/pages/PlanesPage', async () => (await import('@tests/pagina-espia')).paginaEspia('planes/pages/PlanesPage'));
vi.mock('@/features/planes/pages/PlanFormPage', async () => (await import('@tests/pagina-espia')).paginaEspia('planes/pages/PlanFormPage'));
vi.mock('@/features/ventas/pages/VentasPage', async () => (await import('@tests/pagina-espia')).paginaEspia('ventas/pages/VentasPage'));
vi.mock('@/features/liquidaciones/pages/LiquidacionesPage', async () => (await import('@tests/pagina-espia')).paginaEspia('liquidaciones/pages/LiquidacionesPage'));
vi.mock('@/features/liquidaciones/pages/LiquidacionDetallePage', async () => (await import('@tests/pagina-espia')).paginaEspia('liquidaciones/pages/LiquidacionDetallePage'));
vi.mock('@/features/liquidaciones/pages/CuentaDispersionPage', async () => (await import('@tests/pagina-espia')).paginaEspia('liquidaciones/pages/CuentaDispersionPage'));
vi.mock('@/features/agencias/components/Shell', async () => (await import('@tests/pagina-espia')).paginaEspia('agencias/components/Shell'));
// Con sesión lista y sin usuario; el guard se apaga aquí (se prueba en RootLayout.test): solo interesa qué dibuja cada URL.
vi.mock('@/features/auth/model/auth', async () => (await import('@tests/auth-falso')).authFalso());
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

const SHELL_SPY = 'agencias/components/Shell';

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
  '/consentimiento': { page: 'legal/pages/AceptarDocumentosPage', panel: false },
  '/legal/:doc?': { page: 'legal/pages/LegalPage', panel: false },
  '/admin': { page: 'admin/pages/AdminAgenciasPage', panel: false },
  '/admin/dispersiones': { page: 'admin/pages/AdminDispersionesPage', panel: false },
  '/onboarding': { page: 'agencias/pages/OnboardingPage', panel: true },
  '/perfil': { page: 'agencias/pages/PerfilAgenciaPage', panel: true },
  '/resenas': { page: 'resenas/pages/ResenasPage', panel: true },
  '/dashboard': { page: 'resumen/pages/ResumenPage', panel: true },
  '/planes': { page: 'planes/pages/PlanesPage', panel: true },
  '/planes/nuevo': { page: 'planes/pages/PlanFormPage', panel: true },
  '/planes/editar/:id?': { page: 'planes/pages/PlanFormPage', panel: true },
  '/ventas': { page: 'ventas/pages/VentasPage', panel: true },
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
    expect(propsDe(page!), page!).not.toBeNull();
    const insideShell = !!document.querySelector(`[data-envoltorio="${SHELL_SPY}"] [data-pagina="${page}"]`);
    expect(insideShell).toBe(panel);
  });

  it('editar pasa el id como planId y el detalle como id', async () => {
    await openAt('/planes/editar/p-1');
    expect(propsDe('planes/pages/PlanFormPage')).toEqual({ planId: 'p-1' });
    cleanup();
    await openAt('/planes/editar');
    expect(propsDe('planes/pages/PlanFormPage')).toEqual({});
    cleanup();
    await openAt('/planes/nuevo');
    expect(propsDe('planes/pages/PlanFormPage')).toEqual({});
    cleanup();
    await openAt('/liquidaciones/liq-1');
    expect(propsDe('liquidaciones/pages/LiquidacionDetallePage')).toEqual({ id: 'liq-1' });
  });

  it('legal pasa el documento como doc; sin documento, doc vacío', async () => {
    await openAt('/legal/privacidad');
    expect(propsDe('legal/pages/LegalPage')).toEqual({ doc: 'privacidad' });
    cleanup();
    await openAt('/legal');
    expect(propsDe('legal/pages/LegalPage')).toEqual({ doc: '' });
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
      expect(propsDe('legal/pages/LegalPage')).toBeNull();
    },
  );
});
