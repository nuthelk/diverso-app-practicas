import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () =>
  (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-admin', email: 'admin@diverso.app' }),
);

import { signOut } from '@/features/auth/model/auth';
import { theme } from '@/shared/lib/theme';
import AdminHeader from '@/features/admin/components/AdminHeader';

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  theme.set({ preference: 'system' });
  document.documentElement.classList.remove('dark');
  localStorage.clear();
});

// Se dibuja en un router en memoria (`renderWithRoute`): el menú de cuenta lee la ruta y navega al salir.
const renderHeader = (active: 'agencies' | 'payouts') =>
  renderWithRoute(<AdminHeader active={active} />, { route: active === 'agencies' ? '/admin' : '/admin/dispersiones' });

const sections = () => screen.getByRole('navigation', { name: 'Secciones de administración' });
const accountButton = () => screen.getByRole('button', { name: 'Cuenta de Administración' });
const panel = () => document.getElementById(accountButton().getAttribute('aria-controls')!)!;

describe('AdminCabecera', () => {
  it('ofrece las pestañas Agencias y Dispersiones, sin el enlace cruzado de antes', () => {
    renderHeader('agencies');
    const links = within(sections()).getAllByRole('link');
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Agencias', 'Dispersiones']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#/admin', '#/admin/dispersiones']);
    expect(screen.queryByRole('link', { name: 'Dispersiones de prueba' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Verificación de agencias' })).toBeNull();
  });

  it('marca con aria-current solo la pestaña de la pantalla en que estás', () => {
    const { unmount } = renderHeader('agencies');
    expect(within(sections()).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/admin']);
    unmount();

    renderHeader('payouts');
    expect(within(sections()).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/admin/dispersiones']);
  });

  it('lleva la marca con enlace a Agencias y un solo «Modo de prueba»', () => {
    renderHeader('agencies');
    expect(screen.getByRole('link', { name: /^Diverso/ }).getAttribute('href')).toBe('#/admin');
    expect(screen.getAllByText(/Modo de prueba/)).toHaveLength(1);
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('«Actualizar datos» va en la barra, justo antes del menú de la cuenta', () => {
    renderHeader('agencies');
    const refresh = screen.getByRole('button', { name: 'Actualizar datos' });
    expect(refresh.getAttribute('title')).toBe('Actualizar datos');
    expect(refresh.nextElementSibling?.contains(accountButton())).toBe(true);
  });

  it('el menú de cuenta trae el correo del admin y el tema (Sistema / Claro / Oscuro) que antes no tenía', async () => {
    renderHeader('agencies');
    expect(accountButton().getAttribute('aria-expanded')).toBe('false');
    await fireEvent.click(accountButton());
    expect(within(panel()).getByText('Administración')).toBeTruthy();
    expect(within(panel()).getByText('admin@diverso.app')).toBeTruthy();
    const group = within(panel()).getByRole('radiogroup', { name: 'Tema' });
    expect(within(group).getAllByRole('radio').map((r) => r.textContent?.trim())).toEqual(['Sistema', 'Claro', 'Oscuro']);

    await fireEvent.click(within(group).getByRole('radio', { name: 'Oscuro' }));
    expect(theme.get().preference).toBe('dark');
  });

  it('no deja «Cerrar sesión» suelto en la barra: vive en el menú de cuenta y sale desde ahí', async () => {
    renderHeader('payouts');
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
    await fireEvent.click(accountButton());
    await fireEvent.click(within(panel()).getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
