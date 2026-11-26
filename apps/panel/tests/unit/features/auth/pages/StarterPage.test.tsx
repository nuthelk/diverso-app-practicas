import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { agency, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ ready: true, userId: 'u-1', email: 'ana@agencia.co' }));
vi.mock('@/features/agencias/api/agencias.api', () => ({ miAgencia: vi.fn() }));
vi.mock('@/features/legal/api/legal.api', () => ({ consentimientosPendientes: vi.fn() }));

import { currentProfile, signOut } from '@/features/auth/model/auth';
import { miAgencia } from '@/features/agencias/api/agencias.api';
import { consentimientosPendientes } from '@/features/legal/api/legal.api';
import StarterPage from '@/features/auth/pages/StarterPage';

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

// La página vive en /starter; `route()` dice a dónde navegó (reemplaza a `expect(goto)…`).
const renderPage = () => renderWithRoute(<StarterPage />, { route: '/starter' });

describe('Starter', () => {
  it('mientras decide a dónde ir muestra un estado con texto visible', () => {
    vi.mocked(currentProfile).mockReturnValue(new Promise(() => {}));
    renderPage();
    const status = screen.getByRole('status');
    expect(text(status)).toContain('Preparando tu panel');
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });

  it.each([
    ['un admin va a /admin', 'admin', agency(), [], '/admin'],
    ['una agencia sin registro va a /onboarding', 'agencia', null, [], '/onboarding'],
    ['con consentimientos pendientes va a /consentimiento', 'agencia', agency(), ['tratamiento_datos'], '/consentimiento'],
    ['una agencia al día va al resumen', 'agencia', agency(), [], '/dashboard'],
  ])('%s', async (_name, rol, agency, pending, destination) => {
    vi.mocked(currentProfile).mockResolvedValue({ rol } as never);
    vi.mocked(miAgencia).mockResolvedValue(agency);
    vi.mocked(consentimientosPendientes).mockResolvedValue(pending as never);
    const { route } = renderPage();
    await vi.waitFor(() => expect(route()).toBe(destination));
  });

  it('si no puede decidir, lo dice, deja reintentar o salir y no rebota a /login', async () => {
    vi.mocked(currentProfile).mockRejectedValueOnce(new Error('Failed to fetch'));
    const { route } = renderPage();
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toContain('No hay conexión con el servidor');
    expect(route()).toBe('/starter');

    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalled();
    // En React `signOut` no navega: lo hace `useSignOut` (lleva a /login). La pantalla sigue montada (el helper la
    // dibuja en todas las rutas), así que se sigue probando «Reintentar» como en la versión Svelte, donde `goto` era un mock.
    await vi.waitFor(() => expect(route()).toBe('/login'));

    vi.mocked(currentProfile).mockResolvedValue({ rol: 'admin' } as never);
    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await vi.waitFor(() => expect(route()).toBe('/admin'));
  });
});
