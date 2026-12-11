import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-1', email: 'agencia@diverso.app' }));

import { renderWithRoute } from '@tests/render';
import { signOut } from '@/features/auth/model/auth';
import { THEME_STORAGE_KEY, theme } from '@/shared/lib/theme';
import AccountMenu from '@/features/auth/components/AccountMenu';

const status = <span>Medellín · Verificada</span>;

beforeEach(() => {
  theme.set({ preference: 'system' });
  document.documentElement.classList.remove('dark');
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  document.documentElement.classList.remove('dark');
  localStorage.clear();
});

// Se dibuja en un router en memoria (`renderWithRoute`): `goTo()` navega y la ruta actual decide `aria-current`.
let goTo: (to: string) => Promise<void>;
const renderMenu = (props: Partial<ComponentProps<typeof AccountMenu>> = {}) => {
  const r = renderWithRoute(<AccountMenu title="Comuna 13 Graffiti Tours" status={status} {...props} />);
  goTo = r.goTo;
  return r;
};
const button = () => screen.getByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' });
const panel = () => document.getElementById(button().getAttribute('aria-controls')!)!;

describe('MenuCuenta', () => {
  it('arranca cerrado; el botón se llama «Cuenta de» + el título y apunta a su panel', () => {
    renderMenu();
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(panel().hasAttribute('hidden')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });

  it('sin título se llama solo «Cuenta»', () => {
    renderMenu({ title: '' });
    expect(screen.getByRole('button', { name: 'Cuenta' })).toBeTruthy();
  });

  it('abierto muestra el título una vez, el estado que le pasen, Términos y privacidad, el tema y Cerrar sesión', async () => {
    renderMenu();
    await fireEvent.click(button());
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(panel().hasAttribute('hidden')).toBe(false);
    expect(within(panel()).getAllByText('Comuna 13 Graffiti Tours')).toHaveLength(1);
    expect(within(panel()).getByText('Medellín · Verificada')).toBeTruthy();
    expect(within(panel()).getByRole('link', { name: 'Términos y privacidad' }).getAttribute('href')).toBe('#/legal/terminos-agencias');
    expect(within(panel()).getByRole('radiogroup', { name: 'Tema' })).toBeTruthy();
    expect(within(panel()).getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
  });

  it('no repite las secciones del panel: el menú es de la cuenta, no una segunda navegación', async () => {
    renderMenu();
    await fireEvent.click(button());
    const links = within(panel()).getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links).toEqual(['#/legal/terminos-agencias']);
  });

  it('al abrir lleva el foco a su primer control', async () => {
    renderMenu();
    await fireEvent.click(button());
    expect(document.activeElement).toBe(within(panel()).getByRole('link', { name: 'Términos y privacidad' }));
  });

  it('ArrowDown en el botón lo abre', async () => {
    renderMenu();
    await fireEvent.keyDown(button(), { key: 'ArrowDown' });
    expect(button().getAttribute('aria-expanded')).toBe('true');
  });

  it('Escape lo cierra y devuelve el foco al botón', async () => {
    renderMenu();
    await fireEvent.click(button());
    await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button());
  });

  it('Escape con el menú cerrado no roba el foco', async () => {
    renderMenu();
    const other = document.createElement('input');
    document.body.appendChild(other);
    other.focus();
    await fireEvent.keyDown(other, { key: 'Escape' });
    expect(document.activeElement).toBe(other);
    other.remove();
  });

  it('un clic dentro lo deja abierto; fuera lo cierra', async () => {
    renderMenu();
    await fireEvent.click(button());
    await fireEvent.click(panel());
    expect(button().getAttribute('aria-expanded')).toBe('true');
    await fireEvent.click(document.body);
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });

  it('si el foco sale del menú (Tab) se cierra', async () => {
    renderMenu();
    await fireEvent.click(button());
    await fireEvent.focusOut(document.activeElement!, { relatedTarget: document.body });
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });

  it('al navegar a otra ruta se cierra', async () => {
    renderMenu();
    await fireEvent.click(button());
    await goTo('/ventas');
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });

  it('Cerrar sesión cierra el menú y cierra la sesión', async () => {
    renderMenu();
    await fireEvent.click(button());
    await act(async () => {
      fireEvent.click(within(panel()).getByRole('button', { name: 'Cerrar sesión' }));
    });
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });
});

describe('MenuCuenta · botón', () => {
  const classes = () => button().className.split(/\s+/);

  it('no lleva borde, ni sobre el fondo claro ni sobre el monte, y conserva el hover; nada le quita el anillo de foco', () => {
    renderMenu();
    expect(classes()).not.toContain('border');
    expect(classes().filter((c) => /(^|:)border-/.test(c))).toEqual([]);
    expect(classes()).toContain('hover:bg-sunken');
    expect(classes()).toContain('in-[.hero]:hover:bg-hero-line');
    expect(classes().filter((c) => /outline-none|outline-0|focus:outline/.test(c))).toEqual([]);
  });

  it('las iniciales del botón van en un círculo; las del panel conservan la esquina brote', async () => {
    renderMenu();
    const avatar = button().querySelector('.bg-primary')!;
    expect(avatar.className).toContain('rounded-full');
    expect(avatar.className).not.toContain('rounded-block');
    await fireEvent.click(button());
    expect(panel().querySelector('.bg-primary')!.className).toContain('rounded-block');
  });

  it('un avatar propio se pide redondo para el botón (32 px) y con su forma para el panel (42 px)', () => {
    const avatar = vi.fn((size: number, { round }: { round: boolean }) => <span data-size={size} data-round={round} />);
    renderMenu({ avatar });
    expect(avatar).toHaveBeenCalledWith(32, { round: true });
    expect(avatar).toHaveBeenCalledWith(42, { round: false });
    expect(button().querySelector('[data-size="32"]')!.getAttribute('data-round')).toBe('true');
  });
});

describe('MenuCuenta · enlaces propios', () => {
  const PROFILE_LINKS = [{ path: '/perfil', text: 'Perfil de la agencia', icon: 'M3 21h18' }];
  const links = () => within(panel()).getAllByRole('link').map((a) => a.getAttribute('href'));

  it('con enlaces los muestra arriba de Términos y privacidad, apuntando a la ruta del panel', async () => {
    renderMenu({ links: PROFILE_LINKS });
    await fireEvent.click(button());
    expect(links()).toEqual(['#/perfil', '#/legal/terminos-agencias']);
    expect(within(panel()).getByRole('link', { name: 'Perfil de la agencia' })).toBeTruthy();
  });

  it('sin enlaces (el admin) no aparece ninguno propio', async () => {
    renderMenu();
    await fireEvent.click(button());
    expect(within(panel()).queryByRole('link', { name: 'Perfil de la agencia' })).toBeNull();
    expect(links()).toEqual(['#/legal/terminos-agencias']);
  });

  it('marca aria-current="page" solo en la ruta en la que estás', async () => {
    renderMenu({ links: PROFILE_LINKS });
    await fireEvent.click(button());
    expect(within(panel()).getByRole('link', { name: 'Perfil de la agencia' }).hasAttribute('aria-current')).toBe(false);
    await goTo('/perfil');
    await fireEvent.click(button());
    expect(within(panel()).getByRole('link', { name: 'Perfil de la agencia' }).getAttribute('aria-current')).toBe('page');
    expect(within(panel()).getByRole('link', { name: 'Términos y privacidad' }).hasAttribute('aria-current')).toBe(false);
  });

  it('al abrir, el foco entra por el primer enlace propio', async () => {
    renderMenu({ links: PROFILE_LINKS });
    await fireEvent.click(button());
    expect(document.activeElement).toBe(within(panel()).getByRole('link', { name: 'Perfil de la agencia' }));
  });
});

describe('MenuCuenta · tema', () => {
  const radio = (name: string) => within(panel()).getByRole('radio', { name });

  it('ofrece Sistema / Claro / Oscuro como radios y marca la preferencia actual', async () => {
    theme.set({ preference: 'dark' });
    renderMenu();
    await fireEvent.click(button());
    expect(within(panel()).getAllByRole('radio').map((r) => r.textContent?.trim())).toEqual(['Sistema', 'Claro', 'Oscuro']);
    expect(radio('Oscuro').getAttribute('aria-checked')).toBe('true');
    expect(radio('Sistema').getAttribute('aria-checked')).toBe('false');
  });

  it('elegir un tema lo aplica a la página, lo guarda y deja el menú abierto', async () => {
    renderMenu();
    await fireEvent.click(button());
    await fireEvent.click(radio('Oscuro'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(radio('Oscuro').getAttribute('aria-checked')).toBe('true');
    expect(button().getAttribute('aria-expanded')).toBe('true');
    await fireEvent.click(radio('Claro'));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('las flechas sobre el grupo cambian de tema', async () => {
    renderMenu();
    await fireEvent.click(button());
    await fireEvent.keyDown(radio('Sistema'), { key: 'ArrowRight' });
    expect(theme.get().preference).toBe('light');
    expect(radio('Claro').getAttribute('aria-checked')).toBe('true');
  });
});
