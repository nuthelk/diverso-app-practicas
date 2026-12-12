import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

// Se fija que el layout raíz aplica el guard de sesión y que, tras cerrar sesión, el guard lleva a /login (`signOut` no navega).
vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ ready: false }));

import { auth } from '@/features/auth/model/auth';
import { RAIL_STORAGE_KEY, rail } from '@/shared/lib/rail';
import { notify } from '@/shared/lib/toast';
import RootLayout from '@/app/layouts/RootLayout';

beforeEach(() => auth.set({ ready: false, userId: null }));
afterEach(() => {
  cleanup();
  localStorage.clear();
  rail.set({ open: false });
});

async function openAt(url: string) {
  const router = createMemoryRouter(
    [{ element: <RootLayout />, children: [{ path: '*', element: <p>contenido</p> }] }],
    { initialEntries: [url] },
  );
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
  return { route: () => router.state.location.pathname };
}

describe('RaizLayout', () => {
  it('mientras no se sabe si hay sesión muestra un estado de carga, no la página', async () => {
    await openAt('/dashboard');
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeTruthy();
    expect(screen.queryByText('contenido')).toBeNull();
  });

  it('sin sesión, una ruta privada va a /login; las públicas se quedan', async () => {
    const { route } = await openAt('/planes');
    await act(async () => auth.set({ ready: true }));
    expect(route()).toBe('/login');
    cleanup();
    const legal = await openAt('/legal/privacidad');
    await act(async () => auth.set({ ready: true }));
    expect(legal.route()).toBe('/legal/privacidad');
    expect(screen.getByText('contenido')).toBeTruthy();
  });

  it('con sesión, /login va a /starter', async () => {
    const { route } = await openAt('/login');
    await act(async () => auth.set({ ready: true, userId: 'u-1' }));
    expect(route()).toBe('/starter');
  });

  it('al cerrarse la sesión en una ruta privada, el guard lleva a /login', async () => {
    auth.set({ ready: true, userId: 'u-1' });
    const { route } = await openAt('/ventas');
    expect(route()).toBe('/ventas');
    await act(async () => auth.set({ userId: null }));
    expect(route()).toBe('/login');
  });

  it('monta el toast global', async () => {
    auth.set({ ready: true, userId: 'u-1' });
    await openAt('/ventas');
    await act(async () => notify('Plan guardado.'));
    expect(screen.getByRole('status').textContent).toContain('Plan guardado.');
  });

  it('monta una sola vez el anunciador de rutas, también mientras carga la sesión', async () => {
    await openAt('/ventas');
    expect(document.querySelectorAll('#route-announcer')).toHaveLength(1);
  });

  it('al arrancar recupera si el riel lateral quedó extendido en el dispositivo', async () => {
    localStorage.setItem(RAIL_STORAGE_KEY, 'open');
    await openAt('/ventas');
    expect(rail.get().open).toBe(true);
  });
});
