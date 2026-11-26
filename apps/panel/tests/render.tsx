/**
 * Dibuja un componente dentro de un router en memoria, para probar pantallas que leen la ruta o navegan.
 *
 * Uso:
 *   const { route, goTo } = renderWithRoute(<LoginPage />, { route: '/login' });
 *   await vi.waitFor(() => expect(route()).toBe('/starter'));  // la pantalla navegó
 *   await goTo('/ventas');                                       // simula que la persona navega
 *
 * El componente se dibuja en TODAS las rutas (`path: '*'`): navegar no lo desmonta, igual que en los tests originales,
 * donde el componente seguía montado y solo cambiaba la URL. Con `pattern` se puede limitar a una ruta concreta
 * (por ejemplo `/planes/editar/:id?`) para probar un envoltorio que lee `useParams()`.
 */
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { act, render, type RenderResult } from '@testing-library/react';

export interface RouteOptions {
  /** Ruta inicial, sin `#` (por defecto `/`). */
  route?: string;
  /** Patrón de la ruta en la que se dibuja el componente (por defecto `*`: todas). */
  pattern?: string;
}

export interface RouteRender extends RenderResult {
  /** El router en memoria, por si un test necesita mirar su estado completo. */
  router: ReturnType<typeof createMemoryRouter>;
  /** La ruta actual (`pathname`, sin `#` ni query): reemplaza a `expect(goto).toHaveBeenCalledWith('#/x')`. */
  route: () => string;
  /** Navega a otra ruta dentro de `act` (como lo haría un enlace). */
  goTo: (to: string) => Promise<void>;
}

export function renderWithRoute(ui: ReactElement, { route = '/', pattern = '*' }: RouteOptions = {}): RouteRender {
  const router = createMemoryRouter([{ path: pattern, element: ui }], { initialEntries: [route] });
  const result = render(<RouterProvider router={router} />);
  return {
    ...result,
    router,
    route: () => router.state.location.pathname,
    goTo: async (to) => {
      await act(() => router.navigate(to));
    },
  };
}
