import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, data, RouterProvider } from 'react-router';
import { texto } from '@tests/fixtures';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/auth-falso')).authFalso());

import { auth } from '@/features/auth/model/auth';
import ErrorPage, { ErrorScreen } from '@/app/ErrorPage';

// En Svelte la página leía el estado y el error del router; aquí `ErrorScreen` los recibe como props
// (el contenedor `ErrorPage` los saca de `useRouteError`). `errorProps` conserva la forma de aquel mock.
const errorProps = { status: 404, error: { message: 'Not Found' } as { message: string } | null };
const renderScreen = () => render(<ErrorScreen status={errorProps.status} error={errorProps.error} />);

beforeEach(() => {
  errorProps.status = 404;
  errorProps.error = { message: 'Not Found' };
  auth.set({ userId: null });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('+error', () => {
  it('404 sin sesión: título amable y un solo camino, iniciar sesión', () => {
    renderScreen();
    expect(screen.getByRole('heading', { level: 1, name: 'No encontramos esta página' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Iniciar sesión' }).getAttribute('href')).toBe('#/login');
    expect(screen.queryByRole('link', { name: 'Ir al resumen' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });

  it('404 con sesión: vuelve al resumen', () => {
    auth.set({ userId: 'u-1' });
    renderScreen();
    expect(screen.getByRole('link', { name: 'Ir al resumen' }).getAttribute('href')).toBe('#/dashboard');
    expect(screen.queryByRole('link', { name: 'Iniciar sesión' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });

  it('otro error: título distinto, mensaje traducido (no el crudo) y además se puede reintentar', () => {
    errorProps.status = 500;
    errorProps.error = { message: 'Failed to fetch' };
    auth.set({ userId: 'u-1' });
    const { container } = renderScreen();
    expect(screen.getByRole('heading', { level: 1, name: 'Algo salió mal' })).toBeTruthy();
    expect(texto(container)).toContain('No hay conexión con el servidor');
    expect(texto(container)).not.toContain('Failed to fetch');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir al resumen' })).toBeTruthy();
  });

  it('otro error sin sesión: iniciar sesión y reintentar', () => {
    errorProps.status = 500;
    renderScreen();
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });

  it.each([null, { message: '' }, { message: 'Internal Error' }])('un error sin texto útil (%j) usa un mensaje general', (error) => {
    errorProps.status = 500;
    errorProps.error = error;
    const { container } = renderScreen();
    expect(texto(container)).toContain('Ocurrió un error inesperado');
    expect(texto(container)).not.toContain('Internal Error');
  });
});

/** El router, `handleError` y la página de error juntos: `ErrorPage` como errorElement. */
describe('ErrorPage en el router', () => {
  const openWithLoader = async (fail: () => never) => {
    const router = createMemoryRouter([{ path: '/', loader: fail, element: null, errorElement: <ErrorPage /> }]);
    let r!: ReturnType<typeof render>;
    await act(async () => {
      r = render(<RouterProvider router={router} />);
    });
    return r;
  };

  it('una ruta que no existe (404) se explica sin llenar la consola', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await openWithLoader(() => {
      throw data(null, { status: 404, statusText: 'Not Found' });
    });
    expect(screen.getByText('Error 404')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'No encontramos esta página' })).toBeTruthy();
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('un error inesperado se registra en la consola y la página muestra su texto legible', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const e = new Error('Failed to fetch');
    const { container } = await openWithLoader(() => {
      throw e;
    });
    expect(screen.getByText('Error 500')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Algo salió mal' })).toBeTruthy();
    expect(texto(container)).toContain('No hay conexión con el servidor');
    expect(consoleSpy).toHaveBeenCalledWith(e);
  });
});
