import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ userId: null }));

import { auth } from '@/features/auth/model/auth';
import LegalPage from '@/features/legal/pages/LegalPage';

const setHistoryLength = (n: number) => Object.defineProperty(window.history, 'length', { configurable: true, value: n });
let back: ReturnType<typeof vi.spyOn>;

// La página vive en /legal/<doc>; `route()` dice a dónde navegó.
const renderPage = (doc: string) => renderWithRoute(<LegalPage doc={doc} />, { route: `/legal/${doc}` });

beforeEach(() => {
  auth.set({ userId: null });
  back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  delete (window.history as { length?: number }).length;
});

describe('Legal: Volver', () => {
  it('con historial en la pestaña vuelve atrás', async () => {
    setHistoryLength(3);
    const { route } = renderPage('privacidad');
    await fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(back).toHaveBeenCalledOnce();
    expect(route()).toBe('/legal/privacidad');
  });

  it('abierto en una pestaña nueva y sin sesión, lleva a iniciar sesión', async () => {
    setHistoryLength(1);
    const { route } = renderPage('privacidad');
    await fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(route()).toBe('/login');
    expect(back).not.toHaveBeenCalled();
  });

  it('abierto en una pestaña nueva y con sesión, lleva al resumen', async () => {
    setHistoryLength(1);
    auth.set({ userId: 'u-1' });
    const { route } = renderPage('terminos-agencias');
    await fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(route()).toBe('/dashboard');
    expect(back).not.toHaveBeenCalled();
  });
});

describe('Legal: encabezado', () => {
  it('lleva la marca y un botón para cambiar el tema aunque no haya sesión', async () => {
    renderPage('privacidad');
    expect(text(screen.getByRole('banner'))).toContain('Documentos legales');
    await fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));
    expect(screen.getByRole('button', { name: 'Cambiar a modo claro' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo claro' }));
  });
});

describe('Legal: contenido', () => {
  it('muestra la versión, el título, el resumen y cada sección del documento', () => {
    const { container } = renderPage('privacidad');
    expect(screen.getByRole('heading', { level: 1, name: 'Política de tratamiento de datos personales' })).toBeTruthy();
    expect(text(container)).toContain('VERSIÓN V4-2026-12');
    expect(screen.getByRole('heading', { level: 2, name: '1. Responsable' })).toBeTruthy();
  });

  it('el borrador para el piloto académico solo se muestra en desarrollo', () => {
    vi.stubEnv('DEV', true);
    const dev = renderPage('privacidad');
    expect(text(dev.container)).toContain('Borrador para el piloto académico');
    cleanup();
    vi.stubEnv('DEV', false);
    const published = renderPage('privacidad');
    expect(text(published.container)).not.toContain('Borrador');
  });

  it('un documento que no existe lo dice y ofrece los tres que sí', () => {
    renderPage('otro');
    expect(screen.getByRole('heading', { level: 1, name: 'No encontramos ese documento' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Política de tratamiento de datos personales' }).getAttribute('href')).toBe(
      '#/legal/privacidad',
    );
    expect(screen.getAllByRole('link')).toHaveLength(3);
  });
});
