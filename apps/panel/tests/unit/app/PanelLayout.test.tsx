import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

// El marco real consulta la agencia; aquí solo interesa si el layout deja pasar a la persona.
vi.mock('@/features/agencies/components/Shell', () => ({ default: ({ children }: { children: React.ReactNode }) => <div data-testid="marco">{children}</div> }));
vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ ready: true, userId: 'u-1', email: 'ana@agencia.co' }));

import { currentProfile, signOut } from '@/features/auth/model/auth';
import PanelLayout from '@/app/layouts/PanelLayout';

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

/** Abre una URL directa del panel (sin pasar por el Starter). */
async function openAt(url: string) {
  const router = createMemoryRouter(
    [
      { element: <PanelLayout />, children: [{ path: '*', element: <p>contenido</p> }] },
      { path: '/login', element: <p>login</p> },
    ],
    { initialEntries: [url] },
  );
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
  return { route: () => router.state.location.pathname };
}

describe('PanelLayout', () => {
  it.each(['agencia', 'admin'])('deja pasar a una cuenta %s, dentro del marco', async (rol) => {
    vi.mocked(currentProfile).mockResolvedValue({ rol } as never);
    await openAt('/dashboard');
    expect(screen.getByText('contenido')).toBeTruthy();
    expect(screen.getByTestId('marco')).toBeTruthy();
  });

  it('mientras se sabe el rol muestra un estado de carga, no el panel', async () => {
    vi.mocked(currentProfile).mockReturnValue(new Promise(() => {}));
    await openAt('/onboarding');
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeTruthy();
    expect(screen.queryByText('contenido')).toBeNull();
  });

  it.each(['/onboarding', '/planes', '/ventas'])('una cuenta de viajero que escribe %s no ve el panel: se le explica por qué', async (url) => {
    vi.mocked(currentProfile).mockResolvedValue({ rol: 'viajero' } as never);
    await openAt(url);
    expect(screen.getByRole('heading', { level: 1, name: 'Esta es una cuenta de viajero' })).toBeTruthy();
    expect(screen.queryByText('contenido')).toBeNull();
    expect(screen.queryByTestId('marco')).toBeNull();
  });

  it('la cuenta de viajero puede cerrar sesión desde el aviso', async () => {
    vi.mocked(currentProfile).mockResolvedValue({ rol: 'viajero' } as never);
    const { route } = await openAt('/planes');
    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalled();
    await vi.waitFor(() => expect(route()).toBe('/login'));
  });

  it('si no se puede leer el perfil no bloquea: cada página muestra su error y la base protege los datos', async () => {
    vi.mocked(currentProfile).mockRejectedValue(new Error('Failed to fetch'));
    await openAt('/dashboard');
    expect(screen.getByText('contenido')).toBeTruthy();
  });
});
