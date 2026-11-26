import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';

vi.mock('@/features/auth/model/auth', async () => (await import('@tests/auth-falso')).authFalso({ userId: 'u-1', email: 'agencia@diverso.app' }));

import { renderConRuta } from '@tests/render';
import { signOut } from '@/features/auth/model/auth';
import { THEME_STORAGE_KEY, theme } from '@/shared/lib/theme';
import MenuCuenta from '@/features/auth/components/MenuCuenta';

const estado = <span>Medellín · Verificada</span>;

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

// Se dibuja en un router en memoria (`renderConRuta`): `irA()` navega y la ruta actual decide `aria-current`.
let irA: (ruta: string) => Promise<void>;
const pintar = (props: Partial<ComponentProps<typeof MenuCuenta>> = {}) => {
  const r = renderConRuta(<MenuCuenta titulo="Comuna 13 Graffiti Tours" estado={estado} {...props} />);
  irA = r.irA;
  return r;
};
const boton = () => screen.getByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' });
const panel = () => document.getElementById(boton().getAttribute('aria-controls')!)!;

describe('MenuCuenta', () => {
  it('arranca cerrado; el botón se llama «Cuenta de» + el título y apunta a su panel', () => {
    pintar();
    expect(boton().getAttribute('aria-expanded')).toBe('false');
    expect(panel().hasAttribute('hidden')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });

  it('sin título se llama solo «Cuenta»', () => {
    pintar({ titulo: '' });
    expect(screen.getByRole('button', { name: 'Cuenta' })).toBeTruthy();
  });

  it('abierto muestra el título una vez, el estado que le pasen, Términos y privacidad, el tema y Cerrar sesión', async () => {
    pintar();
    await fireEvent.click(boton());
    expect(boton().getAttribute('aria-expanded')).toBe('true');
    expect(panel().hasAttribute('hidden')).toBe(false);
    expect(within(panel()).getAllByText('Comuna 13 Graffiti Tours')).toHaveLength(1);
    expect(within(panel()).getByText('Medellín · Verificada')).toBeTruthy();
    expect(within(panel()).getByRole('link', { name: 'Términos y privacidad' }).getAttribute('href')).toBe('#/legal/terminos-agencias');
    expect(within(panel()).getByRole('radiogroup', { name: 'Tema' })).toBeTruthy();
    expect(within(panel()).getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
  });

  it('no repite las secciones del panel: el menú es de la cuenta, no una segunda navegación', async () => {
    pintar();
    await fireEvent.click(boton());
    const enlaces = within(panel()).getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(enlaces).toEqual(['#/legal/terminos-agencias']);
  });

  it('al abrir lleva el foco a su primer control', async () => {
    pintar();
    await fireEvent.click(boton());
    expect(document.activeElement).toBe(within(panel()).getByRole('link', { name: 'Términos y privacidad' }));
  });

  it('ArrowDown en el botón lo abre', async () => {
    pintar();
    await fireEvent.keyDown(boton(), { key: 'ArrowDown' });
    expect(boton().getAttribute('aria-expanded')).toBe('true');
  });

  it('Escape lo cierra y devuelve el foco al botón', async () => {
    pintar();
    await fireEvent.click(boton());
    await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(boton().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(boton());
  });

  it('Escape con el menú cerrado no roba el foco', async () => {
    pintar();
    const otro = document.createElement('input');
    document.body.appendChild(otro);
    otro.focus();
    await fireEvent.keyDown(otro, { key: 'Escape' });
    expect(document.activeElement).toBe(otro);
    otro.remove();
  });

  it('un clic dentro lo deja abierto; fuera lo cierra', async () => {
    pintar();
    await fireEvent.click(boton());
    await fireEvent.click(panel());
    expect(boton().getAttribute('aria-expanded')).toBe('true');
    await fireEvent.click(document.body);
    expect(boton().getAttribute('aria-expanded')).toBe('false');
  });

  it('si el foco sale del menú (Tab) se cierra', async () => {
    pintar();
    await fireEvent.click(boton());
    await fireEvent.focusOut(document.activeElement!, { relatedTarget: document.body });
    expect(boton().getAttribute('aria-expanded')).toBe('false');
  });

  it('al navegar a otra ruta se cierra', async () => {
    pintar();
    await fireEvent.click(boton());
    await irA('/ventas');
    expect(boton().getAttribute('aria-expanded')).toBe('false');
  });

  it('Cerrar sesión cierra el menú y cierra la sesión', async () => {
    pintar();
    await fireEvent.click(boton());
    await act(async () => {
      fireEvent.click(within(panel()).getByRole('button', { name: 'Cerrar sesión' }));
    });
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(boton().getAttribute('aria-expanded')).toBe('false');
  });
});

describe('MenuCuenta · enlaces propios', () => {
  const PERFIL = [{ ruta: '/perfil', texto: 'Perfil de la agencia', icono: 'M3 21h18' }];
  const enlaces = () => within(panel()).getAllByRole('link').map((a) => a.getAttribute('href'));

  it('con enlaces los muestra arriba de Términos y privacidad, apuntando a la ruta del panel', async () => {
    pintar({ enlaces: PERFIL });
    await fireEvent.click(boton());
    expect(enlaces()).toEqual(['#/perfil', '#/legal/terminos-agencias']);
    expect(within(panel()).getByRole('link', { name: 'Perfil de la agencia' })).toBeTruthy();
  });

  it('sin enlaces (el admin) no aparece ninguno propio', async () => {
    pintar();
    await fireEvent.click(boton());
    expect(within(panel()).queryByRole('link', { name: 'Perfil de la agencia' })).toBeNull();
    expect(enlaces()).toEqual(['#/legal/terminos-agencias']);
  });

  it('marca aria-current="page" solo en la ruta en la que estás', async () => {
    pintar({ enlaces: PERFIL });
    await fireEvent.click(boton());
    expect(within(panel()).getByRole('link', { name: 'Perfil de la agencia' }).hasAttribute('aria-current')).toBe(false);
    await irA('/perfil');
    await fireEvent.click(boton());
    expect(within(panel()).getByRole('link', { name: 'Perfil de la agencia' }).getAttribute('aria-current')).toBe('page');
    expect(within(panel()).getByRole('link', { name: 'Términos y privacidad' }).hasAttribute('aria-current')).toBe(false);
  });

  it('al abrir, el foco entra por el primer enlace propio', async () => {
    pintar({ enlaces: PERFIL });
    await fireEvent.click(boton());
    expect(document.activeElement).toBe(within(panel()).getByRole('link', { name: 'Perfil de la agencia' }));
  });
});

describe('MenuCuenta · tema', () => {
  const radio = (nombre: string) => within(panel()).getByRole('radio', { name: nombre });

  it('ofrece Sistema / Claro / Oscuro como radios y marca la preferencia actual', async () => {
    theme.set({ preference: 'dark' });
    pintar();
    await fireEvent.click(boton());
    expect(within(panel()).getAllByRole('radio').map((r) => r.textContent?.trim())).toEqual(['Sistema', 'Claro', 'Oscuro']);
    expect(radio('Oscuro').getAttribute('aria-checked')).toBe('true');
    expect(radio('Sistema').getAttribute('aria-checked')).toBe('false');
  });

  it('elegir un tema lo aplica a la página, lo guarda y deja el menú abierto', async () => {
    pintar();
    await fireEvent.click(boton());
    await fireEvent.click(radio('Oscuro'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(radio('Oscuro').getAttribute('aria-checked')).toBe('true');
    expect(boton().getAttribute('aria-expanded')).toBe('true');
    await fireEvent.click(radio('Claro'));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('las flechas sobre el grupo cambian de tema', async () => {
    pintar();
    await fireEvent.click(boton());
    await fireEvent.keyDown(radio('Sistema'), { key: 'ArrowRight' });
    expect(theme.get().preference).toBe('light');
    expect(radio('Claro').getAttribute('aria-checked')).toBe('true');
  });
});
