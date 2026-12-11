import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ ready: true, userId: 'u-1', email: 'ana@agencia.co' }));

import { currentProfile } from '@/features/auth/model/auth';
import FocusedLayout from '@/app/layouts/FocusedLayout';

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

/** Abre una URL directa bajo el layout enfocado (sin pasar por el Starter). */
async function openAt(url: string) {
  const router = createMemoryRouter([{ element: <FocusedLayout />, children: [{ path: '*', element: <p>contenido</p> }] }], {
    initialEntries: [url],
  });
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
}

describe('FocusedLayout', () => {
  it('deja pasar a una agencia sin el menú lateral: la página va en el contenido principal', async () => {
    vi.mocked(currentProfile).mockResolvedValue({ rol: 'agencia' } as never);
    await openAt('/onboarding');
    expect(screen.getByRole('main').textContent).toBe('contenido');
    expect(screen.queryByRole('navigation', { name: 'Menú principal' })).toBeNull();
  });

  it('«Saltar al contenido» lleva el foco al contenido principal', async () => {
    vi.mocked(currentProfile).mockResolvedValue({ rol: 'agencia' } as never);
    await openAt('/onboarding');
    fireEvent.click(screen.getByRole('button', { name: 'Saltar al contenido' }));
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  it('mientras se sabe el rol muestra un estado de carga, no la página', async () => {
    vi.mocked(currentProfile).mockReturnValue(new Promise(() => {}));
    await openAt('/onboarding');
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeTruthy();
    expect(screen.queryByText('contenido')).toBeNull();
  });

  it('una cuenta de viajero ve el aviso, no la página', async () => {
    vi.mocked(currentProfile).mockResolvedValue({ rol: 'viajero' } as never);
    await openAt('/onboarding');
    expect(screen.getByRole('heading', { level: 1, name: 'Esta es una cuenta de viajero' })).toBeTruthy();
    expect(screen.queryByText('contenido')).toBeNull();
  });
});
