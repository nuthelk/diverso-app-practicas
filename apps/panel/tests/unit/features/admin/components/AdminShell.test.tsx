import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/auth/model/auth', async () =>
  (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-admin', email: 'admin@diverso.app' }),
);

import { signOut } from '@/features/auth/model/auth';
import { rail } from '@/shared/lib/rail';
import { theme } from '@/shared/lib/theme';
import { ICONS } from '@/shared/ui/icons';
import AdminShell from '@/features/admin/components/AdminShell';

// El riel contraído y el tema del sistema: lo que las pruebas suponen, fijado aquí y no heredado de otro archivo.
beforeEach(() => {
  theme.set({ preference: 'system', dark: false });
  rail.set({ open: false });
  document.documentElement.classList.remove('dark');
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

// Se dibuja en un router en memoria (`renderWithRoute`): el marco lee la ruta y navega al salir.
let route: () => string;
const renderShell = (active: 'agencies' | 'payouts', open = false) => {
  rail.set({ open });
  const r = renderWithRoute(
    <AdminShell active={active}>
      <p>contenido de administración</p>
    </AdminShell>,
    { route: active === 'agencies' ? '/admin' : '/admin/dispersiones' },
  );
  route = r.route;
  return r;
};

const BRAND = 'Diverso, administración, ir a agencias';
const menu = () => screen.getByRole('navigation', { name: 'Menú principal' });
/** Los enlaces de las secciones (sin la marca ni «Términos y privacidad»). */
const sectionLinks = () =>
  within(menu())
    .getAllByRole('link')
    .filter((a) => a.getAttribute('aria-label') !== BRAND && !a.getAttribute('href')!.startsWith('#/legal'));

describe('AdminShell · menú lateral', () => {
  it('ofrece Agencias y Dispersiones, sin el enlace cruzado de antes', () => {
    renderShell('agencies');
    expect(sectionLinks().map((a) => a.getAttribute('aria-label'))).toEqual(['Agencias', 'Dispersiones']);
    expect(sectionLinks().map((a) => a.getAttribute('href'))).toEqual(['#/admin', '#/admin/dispersiones']);
    expect(screen.queryByRole('link', { name: 'Dispersiones de prueba' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Verificación de agencias' })).toBeNull();
  });

  it('los íconos del menú son los del juego compartido, no trazos escritos aquí', () => {
    renderShell('agencies');
    expect(sectionLinks().map((a) => a.querySelector('path')!.getAttribute('d'))).toEqual([ICONS['shield-check'], ICONS.wallet]);
  });

  it('marca con aria-current solo la sección de la pantalla en que estás', () => {
    const { unmount } = renderShell('agencies');
    expect(within(menu()).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/admin']);
    unmount();

    renderShell('payouts');
    expect(within(menu()).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/admin/dispersiones']);
  });

  it('lleva la marca con enlace a Agencias y, extendido, el subtítulo «Administración»', () => {
    renderShell('agencies', true);
    const brand = within(menu()).getByRole('link', { name: BRAND });
    expect(brand.getAttribute('href')).toBe('#/admin');
    expect(brand.querySelector('span[style*="logo_diverso.png"]')).toBeTruthy();
    expect(text(brand)).toBe('DiversoAdministración');
  });

  it('extendido muestra las etiquetas de las secciones', () => {
    renderShell('agencies', true);
    expect(sectionLinks().map((a) => text(a))).toEqual(['Agencias', 'Dispersiones']);
  });

  it('no trae las secciones de la agencia', () => {
    renderShell('payouts');
    expect(screen.queryByRole('link', { name: 'Planes' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Reseñas' })).toBeNull();
  });

  it('el asa extiende y contrae el riel', async () => {
    renderShell('agencies');
    await fireEvent.click(screen.getByRole('button', { name: 'Expandir menú' }));
    expect(screen.getByRole('button', { name: 'Contraer menú' }).getAttribute('aria-expanded')).toBe('true');
    expect(rail.get().open).toBe(true);
  });
});

describe('AdminShell · marco', () => {
  it('un solo «Modo de prueba» (nota) y el contenido dentro de <main>', () => {
    renderShell('agencies');
    expect(screen.getAllByText(/Modo de prueba/)).toHaveLength(1);
    expect(screen.getAllByRole('note').map((n) => text(n))).toEqual(['Modo de prueba: los pagos no mueven dinero real.']);
    expect(within(screen.getByRole('main')).getByText('contenido de administración')).toBeTruthy();
  });

  it('«Saltar al contenido» lleva el foco al contenido', async () => {
    renderShell('payouts');
    await fireEvent.click(screen.getByRole('button', { name: 'Saltar al contenido' }));
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  it('«Actualizar datos» está a mano', () => {
    renderShell('agencies');
    expect(screen.getByRole('button', { name: 'Actualizar datos' }).getAttribute('title')).toBe('Actualizar datos');
  });
});

describe('AdminShell · cuenta', () => {
  it('extendido muestra «Administración» y el correo del admin', () => {
    renderShell('agencies', true);
    expect(within(menu()).getByText('Administración', { selector: 'p' })).toBeTruthy();
    expect(within(menu()).getByText('admin@diverso.app')).toBeTruthy();
  });

  it('el tema (Sistema / Claro / Oscuro) que antes no tenía el admin está en el riel extendido', async () => {
    renderShell('agencies', true);
    const group = screen.getByRole('radiogroup', { name: 'Tema' });
    expect(within(group).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['Sistema', 'Claro', 'Oscuro']);
    await fireEvent.click(within(group).getByRole('radio', { name: 'Oscuro' }));
    expect(theme.get().preference).toBe('dark');
  });

  it('contraído el tema es un solo botón que alterna', async () => {
    renderShell('agencies');
    await fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));
    expect(theme.get().preference).toBe('dark');
  });

  it('«Cerrar sesión» cierra la sesión y lleva a /login', async () => {
    renderShell('payouts');
    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(route()).toBe('/login'));
  });

  it('«Términos y privacidad» está en el riel', () => {
    renderShell('agencies');
    expect(within(menu()).getByRole('link', { name: 'Términos y privacidad' }).getAttribute('href')).toBe('#/legal/terminos-agencias');
  });
});

describe('AdminShell · celular', () => {
  it('la barra de arriba dice la sección actual y la de abajo lleva Agencias, Dispersiones y «Más»', () => {
    const { container } = renderShell('payouts');
    expect(text(container.querySelector('header'))).toContain('Dispersiones');
    const quick = screen.getByRole('navigation', { name: 'Accesos rápidos' });
    expect(within(quick).getAllByRole('link').map((a) => [text(a), a.getAttribute('href')])).toEqual([
      ['Agencias', '#/admin'],
      ['Dispersiones', '#/admin/dispersiones'],
    ]);
    expect(within(quick).getAllByRole('link', { current: 'page' }).map((a) => text(a))).toEqual(['Dispersiones']);
    expect(within(quick).getByRole('button', { name: 'Más' })).toBeTruthy();
  });

  it('«Abrir menú» abre el riel como menú deslizable y Escape lo cierra devolviendo el foco', async () => {
    renderShell('agencies');
    const trigger = screen.getByRole('button', { name: 'Abrir menú' });
    await fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(menu().contains(document.activeElement)).toBe(true);
    await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });
});
