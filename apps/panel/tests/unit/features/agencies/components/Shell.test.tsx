import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/agencies/api/agencies.api', () => ({
  myAgency: vi.fn(),
}));
vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-1', email: 'agencia@diverso.app' }));

import { signOut } from '@/features/auth/model/auth';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { theme } from '@/shared/lib/theme';
import Shell from '@/features/agencies/components/Shell';
import { notifyAgencyChange } from '@/features/agencies/model/agency-changes';
import { toast } from '@/shared/lib/toast';

const children = <p>contenido de la página</p>;

// El router en memoria (`renderWithRoute`): cada test arranca en `/` (antes, `goTo('/')` en afterEach)
// o en la ruta que pida; `goTo()` navega con el marco montado.
let goTo: (path: string) => Promise<void>;
const renderShell = (path = '/') => {
  const r = renderWithRoute(<Shell>{children}</Shell>, { route: path });
  goTo = r.goTo;
  return r;
};

afterEach(() => {
  cleanup(); // desmonta antes de reiniciar los mocks: el efecto de Shell vuelve a llamar a myAgency
  vi.resetAllMocks();
  theme.set({ preference: 'system' });
  document.documentElement.classList.remove('dark');
  localStorage.clear();
});

const SECTIONS = ['Resumen', 'Planes', 'Ventas', 'Estadísticas', 'Liquidaciones', 'Cuenta para dispersiones'];
const PATHS = ['#/dashboard', '#/planes', '#/ventas', '#/estadisticas', '#/liquidaciones', '#/cuenta-dispersiones'];

/** Pinta el marco y espera a que cargue la agencia (el botón de la cuenta toma su nombre). */
async function renderLoaded(partial = {}, path = '/') {
  vi.mocked(myAgency).mockResolvedValue(agency({ nombre: 'Comuna 13 Graffiti Tours', ...partial }));
  const r = renderShell(path);
  await screen.findByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' });
  return r;
}
const sectionsNav = () => screen.getByRole('navigation', { name: 'Secciones del panel' });

describe('Shell · navegación', () => {
  it('ofrece Resumen, Planes, Ventas, Estadísticas, Liquidaciones y Cuenta para dispersiones, en ese orden', async () => {
    await renderLoaded();
    const links = within(sectionsNav()).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('aria-label') ?? text(a))).toEqual(SECTIONS);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(PATHS);
  });

  it('la etiqueta corta «Cuenta» está en el enlace de Cuenta para dispersiones, que conserva el nombre completo', async () => {
    await renderLoaded();
    const account = within(sectionsNav()).getByRole('link', { name: 'Cuenta para dispersiones' });
    expect(within(account).getByText('Cuenta')).toBeTruthy();
  });

  it('la etiqueta corta «Cifras» está en el enlace de Estadísticas, que conserva el nombre completo', async () => {
    await renderLoaded();
    const statistics = within(sectionsNav()).getByRole('link', { name: 'Estadísticas' });
    expect(statistics.getAttribute('href')).toBe('#/estadisticas');
    expect(within(statistics).getByText('Cifras')).toBeTruthy();
  });

  it('marca la sección activa también en el detalle de una liquidación', async () => {
    await renderLoaded({}, '/liquidaciones/liq-1');
    const active = screen.getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'));
    expect(active).toEqual(['#/liquidaciones']);
  });

  it('fuera de las secciones (registro de la agencia) ninguna pestaña queda activa', async () => {
    await renderLoaded({}, '/onboarding');
    expect(screen.queryAllByRole('link', { current: 'page' })).toEqual([]);
  });

  it('el aviso del RNT va en todas las secciones menos en el Resumen, que ya lo muestra arriba', async () => {
    vi.mocked(myAgency).mockResolvedValue(agency({ rnt_vigente_hasta: '2026-11-10' }));
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 25, 12));
    try {
      renderShell('/planes');
      expect(await screen.findByText(/Tu RNT vence el/)).toBeTruthy();
      cleanup();

      renderShell('/dashboard');
      await screen.findByRole('button', { name: 'Cuenta de Aventuras Antioquia' });
      expect(screen.queryByText(/Tu RNT vence el/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('renderiza el contenido de la página', async () => {
    vi.mocked(myAgency).mockResolvedValue(agency());
    renderShell();
    expect(await screen.findByText('contenido de la página')).toBeTruthy();
  });
});

describe('Shell · barra superior', () => {
  it('lleva el colibrí real con «Diverso / Panel de agencias» y un solo enlace al Resumen desde la marca', async () => {
    const { container } = await renderLoaded();
    expect(screen.getByText('Panel de agencias')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Diverso, panel de agencias, ir al resumen' }).map((a) => a.getAttribute('href'))).toEqual(['#/dashboard']);
    const brand = screen.getByRole('link', { name: 'Diverso, panel de agencias, ir al resumen' });
    expect(brand.querySelector('span[style*="logo_diverso.png"]')).toBeTruthy(); // el componente Logo, no una letra
    expect(text(brand)).not.toMatch(/^D\b/);
    expect(container.querySelector('header')).toBeTruthy();
  });

  it('no hay migas ni riel lateral: la ubicación la dice la pestaña activa', async () => {
    const { container } = await renderLoaded({}, '/planes/nuevo');
    expect(container.querySelector('[data-breadcrumbs]')).toBeNull();
    expect(screen.queryByText('Panel · Planes')).toBeNull();
    expect(container.querySelector('aside')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Agencia activa' })).toBeNull();
    expect(within(sectionsNav()).getByRole('link', { current: 'page' }).getAttribute('href')).toBe('#/planes');
  });

  it('la barra superior y las pestañas llevan solo decoración aria-hidden: nada de ruido para el lector de pantalla', async () => {
    const { container } = await renderLoaded();
    const svgs = [...container.querySelectorAll('svg')].filter((s) => s.getAttribute('aria-hidden') !== 'true');
    expect(svgs).toEqual([]);
  });

  it('«Saltar al contenido» lleva el foco al contenido sin cambiar la ruta', async () => {
    await renderLoaded();
    await fireEvent.click(screen.getByRole('button', { name: 'Saltar al contenido' }));
    expect(document.activeElement).toBe(screen.getByRole('main'));
    expect(window.location.hash).toBe('');
  });

  it('«Actualizar datos» es un botón de la barra superior, justo antes del menú de la cuenta', async () => {
    const { container } = await renderLoaded();
    const header = container.querySelector('header')!;
    const refresh = within(header).getByRole('button', { name: 'Actualizar datos' });
    const account = within(header).getByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' });
    expect(refresh.getAttribute('title')).toBe('Actualizar datos');
    expect(refresh.nextElementSibling?.contains(account)).toBe(true);
  });

  it('un solo «Modo de prueba»: ni en la franja ni en el contenido se repite', async () => {
    const { container } = await renderLoaded();
    expect(container.querySelectorAll('.sandbox')).toHaveLength(1);
    expect(screen.getAllByText(/Modo de prueba/)).toHaveLength(1);
    expect(text(container.querySelector('.sandbox'))).toBe('Modo de prueba: los pagos no mueven dinero real');
    expect(container.querySelector('.sandbox')?.getAttribute('role')).toBe('status');
  });
});

describe('Shell · cuenta', () => {
  const button = () => screen.getByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' });
  const panel = () => document.getElementById(button().getAttribute('aria-controls')!)!;

  it('un solo botón de cuenta, cerrado al llegar', async () => {
    await renderLoaded();
    expect(screen.getAllByRole('button', { name: /^Cuenta de / })).toHaveLength(1);
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });

  it('abierto: nombre y estado de la agencia (una vez), Términos y privacidad, tema y Cerrar sesión', async () => {
    await renderLoaded();
    await fireEvent.click(button());
    const menu = panel();
    expect(within(menu).getAllByText('Comuna 13 Graffiti Tours')).toHaveLength(1);
    expect(text(menu)).toContain('Medellín');
    expect(within(menu).getByText('Verificada')).toBeTruthy();
    expect(within(menu).getByRole('link', { name: 'Términos y privacidad' }).getAttribute('href')).toBe('#/legal/terminos-agencias');
    await fireEvent.click(within(menu).getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('el estado de la agencia aparece una sola vez en todo el marco', async () => {
    await renderLoaded();
    expect(screen.getAllByText('Verificada')).toHaveLength(1);
    expect(screen.getAllByText('Comuna 13 Graffiti Tours')).toHaveLength(1);
  });

  it('una agencia con la vigencia del RNT por vencer ve las dos píldoras dentro del menú', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 25, 12));
    try {
      await renderLoaded({ rnt_vigente_hasta: '2026-11-10' });
      expect(screen.getByText('RNT por vencer')).toBeTruthy();
      expect(screen.getAllByText('RNT por vencer')).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('el menú no repite las secciones: es de la cuenta (el perfil de la agencia y los Términos)', async () => {
    await renderLoaded();
    await fireEvent.click(button());
    expect(within(panel()).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#/perfil', '#/legal/terminos-agencias']);
  });

  it('ofrece «Perfil de la agencia» (#/perfil) en el menú de cuenta y no como pestaña', async () => {
    const { container } = await renderLoaded();
    await fireEvent.click(button());
    expect(within(panel()).getByRole('link', { name: 'Perfil de la agencia' }).getAttribute('href')).toBe('#/perfil');
    expect(within(sectionsNav()).queryByRole('link', { name: /Perfil/ })).toBeNull();
    expect(container.querySelectorAll('a[href="#/perfil"]')).toHaveLength(1);
  });

  it('en /perfil el enlace del menú es la página actual y ninguna pestaña queda activa', async () => {
    await renderLoaded({}, '/perfil');
    await fireEvent.click(button());
    expect(within(panel()).getByRole('link', { name: 'Perfil de la agencia' }).getAttribute('aria-current')).toBe('page');
    expect(within(sectionsNav()).queryAllByRole('link', { current: 'page' })).toEqual([]);
  });

  it('con el teclado: se abre, el foco entra, Escape lo cierra y el foco vuelve al botón', async () => {
    await renderLoaded();
    button().focus();
    await fireEvent.keyDown(button(), { key: 'ArrowDown' });
    // Sin `await tick()`: Testing Library envuelve el evento en `act`, que ya corre el efecto que enfoca.
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(panel().contains(document.activeElement)).toBe(true);
    await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button());
  });

  it('al navegar a otra sección se cierra', async () => {
    await renderLoaded();
    await fireEvent.click(button());
    await goTo('/ventas');
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });
});

describe('Shell · avatar de la cuenta', () => {
  it('en el botón, el logo de la agencia va en un círculo; dentro del menú conserva su forma', async () => {
    const logo = 'https://cdn.diverso.app/agency-logos/ag-1/logo.png';
    await renderLoaded({ logo_url: logo });
    const button = screen.getByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' });
    const [inButton, inPanel] = [...document.querySelectorAll<HTMLImageElement>(`img[src="${logo}"]`)];
    expect(button.contains(inButton)).toBe(true);
    expect(inButton.className).toContain('rounded-full');
    expect(inButton.className).not.toContain('rounded-bud');
    expect(inPanel.className).toContain('rounded-bud');
  });

  it('sin logo, las iniciales del botón también van en un círculo', async () => {
    await renderLoaded();
    const button = screen.getByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' });
    expect(button.querySelector('div')!.className).toContain('rounded-full');
  });
});

describe('Shell · tema', () => {
  it('hay UN solo control de tema (Sistema / Claro / Oscuro) en todo el marco, dentro del menú de cuenta', async () => {
    const { container } = await renderLoaded();
    expect(screen.getAllByRole('radiogroup', { hidden: true })).toHaveLength(1);
    expect(screen.getAllByRole('radio', { hidden: true })).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /modo (oscuro|claro)/i, hidden: true })).toBeNull();
    expect(container.querySelector('[aria-pressed]')).toBeNull(); // el interruptor de la barra de antes
    const button = screen.getByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' });
    expect(document.getElementById(button.getAttribute('aria-controls')!)!.contains(screen.getByRole('radiogroup', { hidden: true }))).toBe(true);
  });

  it('elegir «Oscuro» en el menú de cuenta pone la página en oscuro', async () => {
    await renderLoaded();
    await fireEvent.click(screen.getByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Oscuro' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('diverso-panel-theme')).toBe('dark');
  });
});

describe('Shell · celular', () => {
  it('sin botón de hamburguesa: las seis secciones están en una sola barra de navegación', async () => {
    await renderLoaded();
    expect(screen.queryByRole('button', { name: /menú/i })).toBeNull();
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
  });

  it('la barra inferior tiene una columna por sección', async () => {
    await renderLoaded();
    expect(sectionsNav().querySelector('ul')!.getAttribute('class')).toContain('grid-cols-6');
  });

  it('las secciones no se duplican en el marcado: cada una tiene un solo enlace', async () => {
    const { container } = await renderLoaded();
    for (const path of PATHS.slice(1)) expect(container.querySelectorAll(`a[href="${path}"]`)).toHaveLength(1);
    // el Resumen tiene además el enlace de la marca
    expect(container.querySelectorAll('a[href="#/dashboard"]')).toHaveLength(2);
  });

  it('esa barra se fija abajo en pantallas angostas, respeta la zona segura del teléfono y marca la sección actual', async () => {
    await renderLoaded({}, '/ventas');
    const nav = sectionsNav();
    expect(nav.getAttribute('class')).toContain('max-lg:fixed');
    expect(nav.getAttribute('class')).toContain('max-lg:pb-[env(safe-area-inset-bottom)]');
    expect(within(nav).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/ventas']);
  });

  it('el menú de cuenta se alcanza desde la barra superior, sin pasar por la navegación', async () => {
    const { container } = await renderLoaded();
    const header = container.querySelector('header')!;
    expect(within(header).getByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' })).toBeTruthy();
  });

  it('el contenido deja sitio a la barra inferior', async () => {
    await renderLoaded();
    expect(screen.getByRole('main').getAttribute('class')).toContain('max-lg:pb-[calc(84px+env(safe-area-inset-bottom))]');
  });
});

describe('cuando la agencia cambia dentro de una página', () => {
  it('el marco la vuelve a leer sin navegar: el logo nuevo del perfil se ve en el menú de cuenta', async () => {
    await renderLoaded();
    const before = vi.mocked(myAgency).mock.calls.length;
    const logo = 'https://cdn.diverso.app/agency-logos/ag-1/nuevo.png';
    vi.mocked(myAgency).mockResolvedValue(agency({ nombre: 'Comuna 13 Graffiti Tours', logo_url: logo }));
    // La señal cambia fuera de un evento de Testing Library: se envuelve en `act` para que React redibuje.
    await act(async () => notifyAgencyChange());
    await vi.waitFor(() => expect(document.querySelector(`img[src="${logo}"]`)).not.toBeNull());
    expect(vi.mocked(myAgency).mock.calls.length).toBe(before + 1);
  });
});

describe('lecturas de la agencia que se cruzan', () => {
  it('una respuesta vieja que llega tarde no pisa a la nueva: queda el logo nuevo', async () => {
    await renderLoaded();
    const old = 'https://cdn.diverso.app/agency-logos/ag-1/viejo.png';
    const fresh = 'https://cdn.diverso.app/agency-logos/ag-1/nuevo.png';
    let releaseOld!: (a: unknown) => void;
    vi.mocked(myAgency)
      .mockImplementationOnce(() => new Promise((r) => (releaseOld = r as (a: unknown) => void)) as never)
      .mockResolvedValueOnce(agency({ nombre: 'Comuna 13 Graffiti Tours', logo_url: fresh }));
    // Cada aviso en su propio `act` (en Svelte, `await tick()` entre los dos): así son dos lecturas, no una.
    await act(async () => notifyAgencyChange()); // primera lectura: queda colgada
    await act(async () => notifyAgencyChange()); // segunda lectura: responde enseguida con el logo nuevo
    await vi.waitFor(() => expect(document.querySelector(`img[src="${fresh}"]`)).not.toBeNull());
    await act(async () => {
      releaseOld(agency({ nombre: 'Comuna 13 Graffiti Tours', logo_url: old }));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(document.querySelector(`img[src="${old}"]`)).toBeNull();
    expect(document.querySelector(`img[src="${fresh}"]`)).not.toBeNull();
  });
});

describe('Shell · «Actualizar datos»', () => {
  afterEach(() => toast.set({ message: '' }));

  it('vuelve a leer la agencia del marco: una verificación aprobada mientras tanto quita el aviso, sin navegar', async () => {
    await renderLoaded({ estado_verificacion: 'pendiente' }, '/planes');
    expect(screen.getByText(/Tu agencia está en verificación/)).toBeTruthy();

    vi.mocked(myAgency).mockResolvedValue(agency({ nombre: 'Comuna 13 Graffiti Tours', estado_verificacion: 'verificado' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    });
    await vi.waitFor(() => expect(toast.get().message).toBe('Datos actualizados.'));
    expect(screen.queryByText(/Tu agencia está en verificación/)).toBeNull();
  });

  it('si no se pudo leer la agencia lo avisa y el marco sigue como estaba', async () => {
    await renderLoaded();
    vi.mocked(myAgency).mockRejectedValue(new Error('Failed to fetch'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    });
    await vi.waitFor(() => expect(toast.get().message).toBe('No se pudo actualizar. Revisa tu conexión.'));
    expect(screen.getByRole('button', { name: 'Cuenta de Comuna 13 Graffiti Tours' })).toBeTruthy();
  });
});
