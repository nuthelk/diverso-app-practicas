import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup } from '@testing-library/react';
import { renderWithRoute } from '@tests/render';
import RouteAnnouncer from '@/app/RouteAnnouncer';

// Prueba nueva de la migración: SvelteKit traía de serie su anunciador de rutas (`#svelte-announcer`) y React Router
// no. Aquí se fija que el reemplazo se comporta igual: callado al cargar y anuncia el título tras cada navegación.
const TITLE = 'Diverso — Panel de Agencias';

beforeEach(() => {
  document.title = TITLE;
});
afterEach(() => {
  cleanup();
  document.title = '';
});

function announcer() {
  const el = document.getElementById('route-announcer');
  if (!el) throw new Error('No se encontró el anunciador de rutas');
  return el;
}

describe('AnunciadorRuta', () => {
  it('es una región viva asertiva y atómica, oculta a la vista', () => {
    renderWithRoute(<RouteAnnouncer />);
    const el = announcer();
    expect(el.getAttribute('aria-live')).toBe('assertive');
    expect(el.getAttribute('aria-atomic')).toBe('true');
    expect(el.style.position).toBe('absolute');
    expect(el.style.width).toBe('1px');
    expect(el.style.height).toBe('1px');
  });

  it('en la primera carga no anuncia nada', () => {
    renderWithRoute(<RouteAnnouncer />, { route: '/planes' });
    expect(announcer().textContent).toBe('');
  });

  it('al navegar a otra ruta anuncia el título del documento', async () => {
    const { goTo } = renderWithRoute(<RouteAnnouncer />);
    await goTo('/otra');
    expect(announcer().textContent).toBe(TITLE);
  });

  it('sin título anuncia «untitled page», como SvelteKit', async () => {
    document.title = '';
    const { goTo } = renderWithRoute(<RouteAnnouncer />);
    await goTo('/otra');
    expect(announcer().textContent).toBe('untitled page');
  });
});
