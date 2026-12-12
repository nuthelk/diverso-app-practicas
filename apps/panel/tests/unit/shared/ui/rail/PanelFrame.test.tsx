import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

import { RAIL_STORAGE_KEY, rail } from '@/shared/lib/rail';
import { theme } from '@/shared/lib/theme';
import type { NavGroup, NavItem } from '@/shared/ui/rail/navigation';
import PanelFrame from '@/shared/ui/rail/PanelFrame';

const ICON = 'M0 0';
const item = (path: string, label: string, extra: Partial<NavItem> = {}): NavItem => ({ path, label, icon: ICON, ...extra });

const GROUPS: NavGroup[] = [
  { items: [item('/uno', 'Uno'), item('/dos', 'Dos')] },
  { label: 'Más cosas', items: [item('/tres', 'Tres')] },
];
const TABS: NavItem[] = [item('/uno', 'Uno'), item('/dos', 'Dos')];
const LABELS = ['Uno', 'Dos', 'Tres'];
const PATHS = ['#/uno', '#/dos', '#/tres'];
const BRAND_LABEL = 'Marca accesible';
const brand = { href: '#/uno', label: BRAND_LABEL, subtitle: 'Subtítulo' };

const onSignOut = vi.fn();
const account = {
  name: 'Cuenta de prueba',
  status: <span>estado de la cuenta</span>,
  avatar: (size: number) => <i data-avatar={size} />,
  onSignOut,
};

interface FrameOptions {
  groups?: NavGroup[];
  tabs?: NavItem[];
  activePath?: string | null;
  open?: boolean;
  route?: string;
  notice?: ReactNode;
}

let goTo: (path: string) => Promise<void>;
function renderFrame({ groups = GROUPS, tabs = TABS, activePath = '/uno', open = false, route = '/uno', notice }: FrameOptions = {}) {
  rail.set({ open });
  const r = renderWithRoute(
    <PanelFrame brand={brand} groups={groups} tabs={tabs} activePath={activePath} title="Título actual" account={account} notice={notice}>
      <p>contenido de la página</p>
    </PanelFrame>,
    { route },
  );
  goTo = r.goTo;
  return r;
}

const menu = () => screen.getByRole('navigation', { name: 'Menú principal' });
const quick = () => screen.getByRole('navigation', { name: 'Accesos rápidos' });
/** Los enlaces de las secciones del riel (sin la marca ni «Términos y privacidad»). */
const sectionLinks = () =>
  within(menu())
    .getAllByRole('link')
    .filter((a) => PATHS.includes(a.getAttribute('href')!) && a.getAttribute('aria-label') !== BRAND_LABEL);
const handle = () => screen.getByRole('button', { name: /^(Expandir|Contraer) menú$/ });

beforeEach(() => {
  theme.set({ preference: 'system', dark: false });
  rail.set({ open: false });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  theme.set({ preference: 'system', dark: false });
  rail.set({ open: false });
  document.documentElement.classList.remove('dark');
  localStorage.clear();
});

describe('PanelFrame · menú lateral', () => {
  it('es una navegación «Menú principal» con un solo enlace por sección, en el orden de los grupos', () => {
    renderFrame();
    expect(sectionLinks().map((a) => a.getAttribute('aria-label'))).toEqual(LABELS);
    expect(sectionLinks().map((a) => a.getAttribute('href'))).toEqual(PATHS);
    // «Uno» tiene además el enlace de la marca
    for (const path of PATHS) expect(menu().querySelectorAll(`a[href="${path}"]`)).toHaveLength(path === '#/uno' ? 2 : 1);
  });

  it('contraído solo muestra íconos, con el nombre de cada sección como globo; las etiquetas, los grupos y el subtítulo no se dibujan', () => {
    renderFrame();
    expect(sectionLinks().map((a) => a.getAttribute('data-tip'))).toEqual(LABELS);
    expect(sectionLinks().map((a) => text(a))).toEqual(LABELS.map(() => ''));
    expect(within(menu()).queryByText('Más cosas')).toBeNull();
    expect(within(menu()).queryByText('Subtítulo')).toBeNull();
  });

  it('extendido muestra las etiquetas, los grupos con título y el subtítulo de la marca, y ya no hay globos', () => {
    renderFrame({ open: true });
    expect(sectionLinks().map((a) => text(a))).toEqual(LABELS);
    expect(sectionLinks().some((a) => a.hasAttribute('data-tip'))).toBe(false);
    expect(within(menu()).getByText('Más cosas')).toBeTruthy();
    expect(within(menu()).getByText('Subtítulo')).toBeTruthy();
  });

  it('marca con aria-current solo el renglón de `activePath`, y ninguno si es null', () => {
    renderFrame({ activePath: '/dos' });
    expect(within(menu()).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/dos']);
    cleanup();
    renderFrame({ activePath: null });
    expect(screen.queryAllByRole('link', { current: 'page' })).toEqual([]);
  });

  it('lleva el colibrí real y un solo enlace de la marca, que dice «Diverso» y el subtítulo al extenderse', () => {
    renderFrame({ open: true });
    const link = within(menu()).getByRole('link', { name: BRAND_LABEL });
    expect(link.getAttribute('href')).toBe('#/uno');
    expect(link.querySelector('span[style*="logo_diverso.png"]')).toBeTruthy(); // el componente Logo, no una letra
    expect(text(link)).toBe('DiversoSubtítulo');
    expect(screen.getAllByRole('link', { name: BRAND_LABEL })).toHaveLength(1);
  });

  it('«Términos y privacidad» está en el riel, contraído o extendido', () => {
    renderFrame();
    expect(within(menu()).getByRole('link', { name: 'Términos y privacidad' }).getAttribute('href')).toBe('#/legal/terminos-agencias');
    cleanup();
    renderFrame({ open: true });
    expect(within(menu()).getByRole('link', { name: 'Términos y privacidad' }).getAttribute('href')).toBe('#/legal/terminos-agencias');
  });

  it('renderiza el contenido de la página dentro de <main> y el aviso opcional antes que él', () => {
    renderFrame({ notice: <div role="status">aviso de la cuenta</div> });
    const main = screen.getByRole('main');
    expect(within(main).getByText('contenido de la página')).toBeTruthy();
    expect(main.contains(screen.getByRole('status'))).toBe(false);
    expect(screen.getByRole('status').compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('sin aviso no dibuja ninguno', () => {
    renderFrame();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('el menú lateral solo lleva decoración aria-hidden: nada de ruido para el lector de pantalla', () => {
    const { container } = renderFrame({ open: true });
    const svgs = [...container.querySelectorAll('svg')].filter((s) => s.getAttribute('aria-hidden') !== 'true');
    expect(svgs).toEqual([]);
  });
});

describe('PanelFrame · contador de un renglón', () => {
  const withCount = (count?: number, countLabel?: string): NavGroup[] => [
    { items: [item('/uno', 'Uno'), item('/resenas', 'Reseñas', { count, countLabel })] },
  ];

  it('sin contador no dibuja insignia ni punto, y el nombre es la etiqueta', () => {
    renderFrame({ groups: withCount(), open: true });
    expect(within(menu()).getByRole('link', { name: 'Reseñas' })).toBeTruthy();
    expect(menu().querySelector('a[href="#/resenas"] span[aria-hidden="true"]')).toBeNull();
  });

  it('un contador en cero tampoco dibuja nada', () => {
    renderFrame({ groups: withCount(0), open: true });
    expect(within(menu()).getByRole('link', { name: 'Reseñas' })).toBeTruthy();
  });

  it('extendido, la insignia muestra el número y el nombre accesible lo dice con su texto', () => {
    renderFrame({ groups: withCount(2, '2 reseñas sin responder'), open: true });
    const link = within(menu()).getByRole('link', { name: 'Reseñas, 2 reseñas sin responder' });
    expect(link.textContent).toBe('Reseñas2');
  });

  it('contraído, en vez del número hay un punto sobre el ícono, y el nombre accesible sigue diciéndolo', () => {
    renderFrame({ groups: withCount(2, '2 reseñas sin responder') });
    const link = within(menu()).getByRole('link', { name: 'Reseñas, 2 reseñas sin responder' });
    expect(link.textContent).toBe('');
    expect(link.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(1);
  });

  it('sin texto propio para el contador, el nombre accesible usa el número', () => {
    renderFrame({ groups: withCount(5), open: true });
    expect(within(menu()).getByRole('link', { name: 'Reseñas, 5' })).toBeTruthy();
  });
});

describe('PanelFrame · el asa del riel', () => {
  it('arranca contraído: «Expandir menú», aria-expanded falso y apunta al riel', () => {
    renderFrame();
    expect(handle().getAttribute('aria-label')).toBe('Expandir menú');
    expect(handle().getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(handle().getAttribute('aria-controls')!)!.contains(menu())).toBe(true);
  });

  it('al pulsarla el riel se extiende («Contraer menú»), muestra las etiquetas y lo recuerda en el dispositivo', async () => {
    renderFrame();
    await fireEvent.click(handle());
    expect(handle().getAttribute('aria-label')).toBe('Contraer menú');
    expect(handle().getAttribute('aria-expanded')).toBe('true');
    expect(sectionLinks().map((a) => text(a))).toEqual(LABELS);
    expect(localStorage.getItem(RAIL_STORAGE_KEY)).toBe('open');
  });

  it('pulsarla otra vez lo contrae y también lo recuerda', async () => {
    renderFrame({ open: true });
    await fireEvent.click(handle());
    expect(handle().getAttribute('aria-expanded')).toBe('false');
    expect(sectionLinks().map((a) => text(a))).toEqual(LABELS.map(() => ''));
    expect(localStorage.getItem(RAIL_STORAGE_KEY)).toBe('closed');
  });

  it('con el riel recordado como extendido el marco nace extendido', () => {
    renderFrame({ open: true });
    expect(handle().getAttribute('aria-expanded')).toBe('true');
  });

  it('extender el riel no cambia la ruta ni el contenido de la página', async () => {
    const { route } = renderFrame({ route: '/dos' });
    await fireEvent.click(handle());
    expect(route()).toBe('/dos');
    expect(screen.getByText('contenido de la página')).toBeTruthy();
  });
});

describe('PanelFrame · franja de prueba y herramientas', () => {
  it('«Modo de prueba» es una nota (role="note") única con el texto completo', () => {
    const { container } = renderFrame();
    expect(screen.getAllByRole('note').map((n) => text(n))).toEqual(['Modo de prueba: los pagos no mueven dinero real.']);
    expect(container.querySelectorAll('.sandbox')).toHaveLength(1);
    expect(screen.getAllByText(/Modo de prueba/)).toHaveLength(1);
  });

  it('la nota va arriba del contenido: antes que <main> en el marcado', () => {
    renderFrame();
    const note = screen.getByRole('note');
    expect(note.compareDocumentPosition(screen.getByRole('main')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('«Saltar al contenido» lleva el foco al contenido sin cambiar la ruta', async () => {
    renderFrame();
    await fireEvent.click(screen.getByRole('button', { name: 'Saltar al contenido' }));
    expect(document.activeElement).toBe(screen.getByRole('main'));
    expect(window.location.hash).toBe('');
  });

  it('«Actualizar datos» es un solo botón con su nombre accesible, fuera del menú', () => {
    renderFrame();
    const refresh = screen.getByRole('button', { name: 'Actualizar datos' });
    expect(refresh.getAttribute('title')).toBe('Actualizar datos');
    expect(menu().contains(refresh)).toBe(false);
    expect(screen.getAllByRole('button', { name: 'Actualizar datos' })).toHaveLength(1);
  });
});

describe('PanelFrame · cuenta', () => {
  it('extendido: nombre (una vez), estado de la cuenta y el botón «Cerrar sesión»', () => {
    renderFrame({ open: true });
    expect(screen.getAllByText('Cuenta de prueba')).toHaveLength(1);
    expect(within(menu()).getByText('estado de la cuenta')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Cerrar sesión' })).toHaveLength(1);
  });

  it('contraído: el nombre y el estado quedan para el lector de pantalla y «Cerrar sesión» es un renglón con ícono', () => {
    renderFrame();
    expect(screen.getAllByText('Cuenta de prueba')).toHaveLength(1);
    expect(screen.getAllByText('estado de la cuenta')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Cerrar sesión' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Cerrar sesión' }).getAttribute('data-tip')).toBe('Cerrar sesión');
  });

  it('«Cerrar sesión» avisa a quien arma el marco (contraído)', async () => {
    renderFrame();
    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('«Cerrar sesión» avisa a quien arma el marco (extendido)', async () => {
    renderFrame({ open: true });
    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('el avatar de la cuenta va en el riel (36 px) y en la barra del celular (32 px)', () => {
    const { container } = renderFrame();
    expect(menu().querySelector('[data-avatar="36"]')).toBeTruthy();
    expect(container.querySelector('header [data-avatar="32"]')).toBeTruthy();
  });
});

describe('PanelFrame · tema', () => {
  it('contraído hay un solo botón que alterna entre claro y oscuro, sin grupo de radios', async () => {
    renderFrame();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('diverso-panel-theme')).toBe('dark');
    await fireEvent.click(screen.getByRole('button', { name: 'Cambiar a modo claro' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('diverso-panel-theme')).toBe('light');
  });

  it('extendido hay «Tema» con Sistema / Claro / Oscuro como radios y ningún botón de alternar', () => {
    renderFrame({ open: true });
    const group = screen.getByRole('radiogroup', { name: 'Tema' });
    expect(within(group).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['Sistema', 'Claro', 'Oscuro']);
    expect(within(group).getByRole('radio', { name: 'Sistema' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('button', { name: /^Cambiar a modo/ })).toBeNull();
  });

  it('elegir «Oscuro» pone la página en oscuro y guarda la preferencia', async () => {
    renderFrame({ open: true });
    await fireEvent.click(screen.getByRole('radio', { name: 'Oscuro' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('diverso-panel-theme')).toBe('dark');
    expect(screen.getByRole('radio', { name: 'Oscuro' }).getAttribute('aria-checked')).toBe('true');
  });

  it('las flechas eligen el radio vecino y le pasan el foco; solo el elegido entra con Tab', async () => {
    renderFrame({ open: true });
    const system = screen.getByRole('radio', { name: 'Sistema' });
    expect(system.getAttribute('tabindex')).toBe('0');
    expect(screen.getByRole('radio', { name: 'Claro' }).getAttribute('tabindex')).toBe('-1');
    system.focus();
    await fireEvent.keyDown(system, { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: 'Claro' }).getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Claro' }));
    expect(localStorage.getItem('diverso-panel-theme')).toBe('light');
  });

  it('hay un solo control de tema en todo el marco', () => {
    renderFrame({ open: true });
    expect(screen.getAllByRole('radiogroup')).toHaveLength(1);
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });
});

describe('PanelFrame · celular', () => {
  it('la barra de arriba trae «Abrir menú», el colibrí y el título de la sección', () => {
    const { container } = renderFrame();
    const bar = container.querySelector('header')!;
    expect(within(bar).getByRole('button', { name: 'Abrir menú' })).toBeTruthy();
    expect(text(bar)).toContain('Título actual');
    expect(bar.querySelector('span[style*="logo_diverso.png"]')).toBeTruthy();
  });

  it('la barra de abajo lleva las pestañas que se le pasan y «Más»', () => {
    renderFrame();
    const links = within(quick()).getAllByRole('link');
    expect(links.map((a) => text(a))).toEqual(['Uno', 'Dos']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#/uno', '#/dos']);
    expect(within(quick()).getByRole('button', { name: 'Más' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('la barra de abajo marca la pestaña de `activePath`', () => {
    renderFrame({ activePath: '/dos' });
    expect(within(quick()).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/dos']);
  });

  it('«Abrir menú» abre el riel como menú deslizable: las etiquetas se ven, el foco entra y hay telón', async () => {
    renderFrame();
    const trigger = screen.getByRole('button', { name: 'Abrir menú' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('rail-scrim')).toBeNull();
    await fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('rail-scrim')).toBeTruthy();
    expect(sectionLinks().map((a) => text(a))).toEqual(LABELS);
    expect(document.activeElement).toBe(within(menu()).getByRole('link', { name: BRAND_LABEL }));
    // el riel de escritorio sigue contraído: abrir el menú del celular no lo recuerda
    expect(rail.get().open).toBe(false);
    expect(localStorage.getItem(RAIL_STORAGE_KEY)).toBeNull();
  });

  it('con el menú abierto, el resto de la página queda inerte', async () => {
    renderFrame();
    expect(screen.getByRole('main').closest('[inert]')).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    expect(screen.getByRole('main').closest('[inert]')).not.toBeNull();
    expect(menu().closest('[inert]')).toBeNull();
  });

  it('Escape cierra el menú y el foco vuelve a «Abrir menú»', async () => {
    renderFrame();
    const trigger = screen.getByRole('button', { name: 'Abrir menú' });
    await fireEvent.click(trigger);
    await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('rail-scrim')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('pulsar el telón cierra el menú y el foco vuelve al botón', async () => {
    renderFrame();
    const trigger = screen.getByRole('button', { name: 'Abrir menú' });
    await fireEvent.click(trigger);
    await fireEvent.click(screen.getByTestId('rail-scrim'));
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  it('«Más» de la barra de abajo también abre el menú y el foco vuelve a «Más» al cerrar', async () => {
    renderFrame();
    const more = within(quick()).getByRole('button', { name: 'Más' });
    await fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(within(menu()).getByRole('link', { name: BRAND_LABEL }));
    await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(more);
  });

  it('al elegir una sección el menú se cierra', async () => {
    renderFrame();
    const trigger = screen.getByRole('button', { name: 'Abrir menú' });
    await fireEvent.click(trigger);
    await goTo('/dos');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('rail-scrim')).toBeNull();
  });

  it('Escape sin el menú abierto no hace nada', async () => {
    renderFrame();
    const more = within(quick()).getByRole('button', { name: 'Más' });
    more.focus();
    await fireEvent.keyDown(more, { key: 'Escape' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(more);
  });

  it('al ensanchar la pantalla a escritorio el menú deslizable se cierra', async () => {
    const listeners = new Set<() => void>();
    const state = { matches: false };
    vi.stubGlobal('matchMedia', (media: string) => ({
      get matches() {
        return state.matches;
      },
      media,
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    }));
    renderFrame();
    const trigger = screen.getByRole('button', { name: 'Abrir menú' });
    await fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    await act(async () => {
      state.matches = true;
      listeners.forEach((listener) => listener());
    });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('rail-scrim')).toBeNull();
  });
});
