import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { agency, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ ready: true, userId: 'u-1', email: 'ana@agencia.co' }));
vi.mock('@/features/agencies/api/agencies.api', () => ({ myAgency: vi.fn() }));
vi.mock('@/features/legal/api/legal.api', () => ({ pendingConsents: vi.fn() }));

import { currentProfile, signOut } from '@/features/auth/model/auth';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { pendingConsents } from '@/features/legal/api/legal.api';
import StarterPage from '@/features/auth/pages/StarterPage';

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

// La página vive en /starter; `route()` dice a dónde navegó.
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
  ])('%s', async (_name, role, agency, pending, destination) => {
    vi.mocked(currentProfile).mockResolvedValue({ rol: role } as never);
    vi.mocked(myAgency).mockResolvedValue(agency);
    vi.mocked(pendingConsents).mockResolvedValue(pending as never);
    const { route } = renderPage();
    await vi.waitFor(() => expect(route()).toBe(destination));
  });

  it('una cuenta de viajero no entra: explica por qué, no busca agencia y deja cerrar sesión', async () => {
    vi.mocked(currentProfile).mockResolvedValue({ rol: 'viajero' } as never);
    const { route } = renderPage();
    const heading = await screen.findByRole('heading', { level: 1, name: 'Esta es una cuenta de viajero' });
    expect(text(heading.closest('main'))).toContain('El panel es solo para agencias');
    expect(text(heading.closest('main'))).toContain('crea una cuenta nueva con otro correo');
    expect(myAgency).not.toHaveBeenCalled();
    expect(route()).toBe('/starter');

    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalled();
    await vi.waitFor(() => expect(route()).toBe('/login'));
  });

  it('si no puede decidir, lo dice, deja reintentar o salir y no rebota a /login', async () => {
    vi.mocked(currentProfile).mockRejectedValueOnce(new Error('Failed to fetch'));
    const { route } = renderPage();
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toContain('No hay conexión con el servidor');
    expect(route()).toBe('/starter');

    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalled();
    // `signOut` no navega: lo hace `useSignOut` (lleva a /login). La pantalla sigue montada (el helper la dibuja en
    // todas las rutas), así que se puede seguir probando «Reintentar».
    await vi.waitFor(() => expect(route()).toBe('/login'));

    vi.mocked(currentProfile).mockResolvedValue({ rol: 'admin' } as never);
    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await vi.waitFor(() => expect(route()).toBe('/admin'));
  });
});
