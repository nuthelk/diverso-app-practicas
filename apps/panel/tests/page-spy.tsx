/**
 * Componente espía para reemplazar una página (o cualquier componente con export default) en un test: dibuja un
 * `<p data-pagina="name">` con sus props en JSON, y si recibe `children` los dibuja dentro de `<div data-envoltorio>`.
 *
 * Uso (el factory de `vi.mock` importa el helper adentro porque no puede usar variables del archivo):
 *   vi.mock('@/features/ventas/pages/VentasPage', async () => (await import('@tests/page-spy')).pageSpy('ventas/pages/VentasPage'));
 *   expect(document.querySelector('[data-pagina="ventas/pages/VentasPage"]')).toBeTruthy();
 */
import type { ReactNode } from 'react';

export function pageSpy(name: string) {
  function Spy({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) {
    return (
      <>
        <p data-pagina={name}>{JSON.stringify(props)}</p>
        {children !== undefined && <div data-envoltorio={name}>{children}</div>}
      </>
    );
  }
  return { default: Spy };
}

/** Las props con que se dibujó la página espía `nombre` (o null si no está en pantalla). */
export function propsOf(name: string): Record<string, unknown> | null {
  const el = document.querySelector(`[data-pagina="${name}"]`);
  return el ? JSON.parse(el.textContent ?? '{}') : null;
}
