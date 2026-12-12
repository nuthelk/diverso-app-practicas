import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/agencies/api/agencies.api', () => ({
  myAgency: vi.fn(),
}));
vi.mock('@/features/reviews/api/summary.api', () => ({ agencyReviewCounts: vi.fn() }));
vi.mock('@/features/auth/model/auth', async () => (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-1', email: 'agencia@diverso.app' }));

import { signOut } from '@/features/auth/model/auth';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { agencyReviewCounts } from '@/features/reviews/api/summary.api';
import { notifyReviewChange } from '@/features/reviews/model/review-changes';
import { rail } from '@/shared/lib/rail';
import { theme } from '@/shared/lib/theme';
import Shell from '@/features/agencies/components/Shell';
import { notifyAgencyChange } from '@/features/agencies/model/agency-changes';
import { toast } from '@/shared/lib/toast';

const children = <p>contenido de la página</p>;

// El router en memoria (`renderWithRoute`): cada test arranca en `/`
// o en la ruta que pida; `goTo()` navega con el marco montado.
let goTo: (path: string) => Promise<void>;
let route: () => string;
const renderShell = (path = '/') => {
  const r = renderWithRoute(<Shell>{children}</Shell>, { route: path });
  goTo = r.goTo;
  route = r.route;
  return r;
};

beforeEach(() => {
  // Sin reseñas por responder salvo que la prueba diga otra cosa; el riel y el tema, los de un dispositivo nuevo.
  vi.mocked(agencyReviewCounts).mockResolvedValue({ plans: [], replies: 0 });
  theme.set({ preference: 'system', dark: false });
  rail.set({ open: false });
});

afterEach(() => {
  cleanup(); // desmonta antes de reiniciar los mocks: el efecto de Shell vuelve a llamar a myAgency
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  theme.set({ preference: 'system', dark: false });
  rail.set({ open: false });
  document.documentElement.classList.remove('dark');
  localStorage.clear();
});

const SECTIONS = ['Resumen', 'Planes', 'Ventas', 'Estadísticas', 'Reseñas', 'Liquidaciones', 'Cuenta para dispersiones', 'Perfil de la agencia'];
const PATHS = [
  '#/dashboard',
  '#/planes',
  '#/ventas',
  '#/estadisticas',
  '#/resenas',
  '#/liquidaciones',
  '#/cuenta-dispersiones',
  '#/perfil',
];
const BRAND = 'Diverso, panel de agencias, ir al resumen';

/** Pinta el marco y espera a que cargue la agencia (el renglón de la cuenta toma su nombre). `open`: el riel arranca extendido. */
async function renderLoaded(partial = {}, path = '/', { open = false } = {}) {
  rail.set({ open });
  vi.mocked(myAgency).mockResolvedValue(agency({ nombre: 'Comuna 13 Graffiti Tours', ...partial }));
  const r = renderShell(path);
  await screen.findByText('Comuna 13 Graffiti Tours');
  return r;
}
const menu = () => screen.getByRole('navigation', { name: 'Menú principal' });
const quick = () => screen.getByRole('navigation', { name: 'Accesos rápidos' });
/** Los enlaces de las secciones del riel (sin la marca ni «Términos y privacidad»). */
const sectionLinks = () =>
  within(menu())
    .getAllByRole('link')
    .filter((a) => PATHS.includes(a.getAttribute('href')!) && a.getAttribute('aria-label') !== BRAND);
const handle = () => screen.getByRole('button', { name: /^(Expandir|Contraer) menú$/ });

describe('Shell · menú lateral', () => {
  it('es una navegación «Menú principal» con Resumen, Planes, Ventas, Estadísticas, Reseñas, Liquidaciones, Cuenta para dispersiones y Perfil, en ese orden', async () => {
    await renderLoaded();
    const links = sectionLinks();
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual(SECTIONS);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(PATHS);
  });

  it('Reseñas y Perfil de la agencia ya están en el menú, y cada sección tiene un solo enlace en el riel', async () => {
    await renderLoaded();
    for (const path of PATHS.slice(1)) expect(menu().querySelectorAll(`a[href="${path}"]`)).toHaveLength(1);
    // el Resumen tiene además el enlace de la marca
    expect(menu().querySelectorAll('a[href="#/dashboard"]')).toHaveLength(2);
  });

  it('contraído solo muestra íconos, con el nombre de cada sección como globo; las etiquetas y los grupos no se dibujan', async () => {
    await renderLoaded();
    expect(sectionLinks().map((a) => a.getAttribute('data-tip'))).toEqual(SECTIONS);
    expect(sectionLinks().map((a) => text(a))).toEqual(SECTIONS.map(() => ''));
    expect(within(menu()).queryByText('Pagos')).toBeNull();
    expect(within(menu()).queryByText('Agencia')).toBeNull();
    expect(within(menu()).queryByText('Panel de agencias')).toBeNull();
  });

  it('extendido muestra las etiquetas y los grupos «Pagos» y «Agencia», y ya no hay globos', async () => {
    await renderLoaded({}, '/', { open: true });
    expect(sectionLinks().map((a) => text(a))).toEqual(SECTIONS);
    expect(sectionLinks().some((a) => a.hasAttribute('data-tip'))).toBe(false);
    expect(within(menu()).getByText('Pagos')).toBeTruthy();
    expect(within(menu()).getByText('Agencia')).toBeTruthy();
    expect(within(menu()).getByText('Panel de agencias')).toBeTruthy();
  });

  it('marca la sección activa con aria-current, también en el detalle de una liquidación', async () => {
    await renderLoaded({}, '/liquidaciones/liq-1');
    expect(within(menu()).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/liquidaciones']);
  });

  it('Reseñas y Perfil de la agencia se marcan como página actual en sus rutas', async () => {
    await renderLoaded({}, '/resenas');
    expect(within(menu()).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/resenas']);
    await goTo('/perfil');
    expect(within(menu()).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/perfil']);
  });

  it('fuera de las secciones (registro de la agencia) ningún renglón queda activo', async () => {
    await renderLoaded({}, '/onboarding');
    expect(screen.queryAllByRole('link', { current: 'page' })).toEqual([]);
  });

  it('lleva el colibrí real y un solo enlace al Resumen desde la marca, que dice «Diverso / Panel de agencias» al extenderse', async () => {
    await renderLoaded({}, '/', { open: true });
    const brand = within(menu()).getByRole('link', { name: BRAND });
    expect(brand.getAttribute('href')).toBe('#/dashboard');
    expect(brand.querySelector('span[style*="logo_diverso.png"]')).toBeTruthy(); // el componente Logo, no una letra
    expect(text(brand)).toBe('DiversoPanel de agencias');
    expect(screen.getAllByRole('link', { name: BRAND })).toHaveLength(1);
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
      await screen.findByText('Aventuras Antioquia');
      expect(screen.queryByText(/Tu RNT vence el/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('el aviso de verificación se ve fuera del Resumen', async () => {
    await renderLoaded({ estado_verificacion: 'pendiente' }, '/planes');
    expect(screen.getByText(/Tu agencia está en verificación/)).toBeTruthy();
  });

  it('renderiza el contenido de la página dentro de <main>', async () => {
    vi.mocked(myAgency).mockResolvedValue(agency());
    renderShell();
    expect(within(await screen.findByRole('main')).getByText('contenido de la página')).toBeTruthy();
  });
});

describe('Shell · reseñas sin responder', () => {
  const reviewsLink = () => within(menu()).getByRole('link', { name: /^Reseñas/ });
  const pending = (count: number, replies = 0) =>
    vi.mocked(agencyReviewCounts).mockResolvedValue({ plans: [{ title: 'Guatapé', average: 5, count }], replies });

  it('cuenta las reseñas de la agencia sin respuesta y el enlace lo dice con su nombre accesible', async () => {
    pending(10, 7);
    await renderLoaded({ id: 'ag-7' }, '/', { open: true });
    await vi.waitFor(() => expect(reviewsLink().getAttribute('aria-label')).toBe('Reseñas, 3 reseñas sin responder'));
    expect(agencyReviewCounts).toHaveBeenCalledWith('ag-7');
    expect(text(reviewsLink())).toBe('Reseñas3');
    expect(reviewsLink().getAttribute('href')).toBe('#/resenas');
  });

  it('con una sola lo dice en singular y contraído la marca es un punto sin número', async () => {
    pending(2, 1);
    await renderLoaded();
    await vi.waitFor(() => expect(reviewsLink().getAttribute('aria-label')).toBe('Reseñas, 1 reseña sin responder'));
    expect(text(reviewsLink())).toBe('');
  });

  it('sin reseñas por responder no hay insignia y solo Reseñas la lleva', async () => {
    pending(4, 4);
    await renderLoaded({}, '/', { open: true });
    await vi.waitFor(() => expect(agencyReviewCounts).toHaveBeenCalled());
    expect(reviewsLink().getAttribute('aria-label')).toBe('Reseñas');
    expect(sectionLinks().map((a) => text(a))).toEqual(SECTIONS);
  });

  it('se vuelve a contar cuando se publica una respuesta', async () => {
    pending(5, 1);
    await renderLoaded({}, '/', { open: true });
    await vi.waitFor(() => expect(text(reviewsLink())).toBe('Reseñas4'));
    pending(5, 2);
    act(() => notifyReviewChange());
    await vi.waitFor(() => expect(text(reviewsLink())).toBe('Reseñas3'));
  });

  it('si la cuenta no se puede leer el menú sigue igual, sin insignia ni error', async () => {
    vi.mocked(agencyReviewCounts).mockRejectedValue(new Error('sin red'));
    await renderLoaded({}, '/', { open: true });
    await vi.waitFor(() => expect(agencyReviewCounts).toHaveBeenCalled());
    expect(reviewsLink().getAttribute('aria-label')).toBe('Reseñas');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Shell · cuenta', () => {
  it('extendido: nombre (una vez), ciudad y estado de la agencia, y el botón «Cerrar sesión»', async () => {
    await renderLoaded({}, '/', { open: true });
    expect(screen.getAllByText('Comuna 13 Graffiti Tours')).toHaveLength(1);
    expect(text(menu())).toContain('Medellín');
    expect(within(menu()).getByText('Verificada')).toBeTruthy();
    expect(screen.getAllByText('Verificada')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Cerrar sesión' })).toHaveLength(1);
  });

  it('contraído: el nombre y el estado quedan para el lector de pantalla y «Cerrar sesión» es un renglón con ícono', async () => {
    await renderLoaded();
    expect(screen.getAllByText('Comuna 13 Graffiti Tours')).toHaveLength(1);
    expect(screen.getAllByText('Verificada')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Cerrar sesión' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Cerrar sesión' }).getAttribute('data-tip')).toBe('Cerrar sesión');
  });

  it('«Cerrar sesión» cierra la sesión y lleva a /login (contraído)', async () => {
    await renderLoaded({}, '/ventas');
    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(route()).toBe('/login'));
  });

  it('«Cerrar sesión» cierra la sesión y lleva a /login (extendido)', async () => {
    await renderLoaded({}, '/ventas', { open: true });
    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(signOut).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(route()).toBe('/login'));
  });

  it('una agencia con la vigencia del RNT por vencer ve las dos píldoras en la cuenta', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 25, 12));
    try {
      await renderLoaded({ rnt_vigente_hasta: '2026-11-10' });
      expect(screen.getAllByText('Verificada')).toHaveLength(1);
      expect(screen.getAllByText('RNT por vencer')).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('el perfil de la agencia está en el menú (#/perfil), no en un menú de cuenta aparte', async () => {
    await renderLoaded();
    expect(screen.getAllByRole('link', { name: 'Perfil de la agencia' }).map((a) => a.getAttribute('href'))).toEqual(['#/perfil']);
    expect(screen.queryByRole('button', { name: /^Cuenta de / })).toBeNull();
  });
});

describe('Shell · avatar de la cuenta', () => {
  it('con logo, la imagen decorativa va en el riel y en la barra del celular', async () => {
    const logo = 'https://cdn.diverso.app/agency-logos/ag-1/logo.png';
    await renderLoaded({ logo_url: logo });
    const images = [...document.querySelectorAll<HTMLImageElement>(`img[src="${logo}"]`)];
    expect(images).toHaveLength(2);
    expect(images.every((img) => img.getAttribute('alt') === '')).toBe(true);
    expect(menu().contains(images[0])).toBe(true);
  });

  it('sin logo, el avatar lleva las iniciales de la agencia', async () => {
    await renderLoaded();
    expect(within(menu()).getByText('C1')).toBeTruthy(); // las dos primeras palabras: «Comuna» y «13»
  });
});

describe('Shell · celular', () => {
  it('la barra de arriba trae «Abrir menú», el colibrí y la sección actual', async () => {
    const { container } = await renderLoaded({}, '/ventas');
    const bar = container.querySelector('header')!;
    expect(within(bar).getByRole('button', { name: 'Abrir menú' })).toBeTruthy();
    expect(text(bar)).toContain('Ventas');
    expect(bar.querySelector('span[style*="logo_diverso.png"]')).toBeTruthy();
  });

  it('la sección actual de la barra sigue a la ruta; fuera del menú dice «Panel de agencias»', async () => {
    const { container } = await renderLoaded({}, '/planes/nuevo');
    expect(text(container.querySelector('header'))).toContain('Planes');
    await goTo('/onboarding');
    expect(text(container.querySelector('header'))).toContain('Panel de agencias');
  });

  it('la barra de abajo lleva Resumen, Planes, Ventas, Pagos (a Liquidaciones) y «Más»', async () => {
    await renderLoaded();
    const links = within(quick()).getAllByRole('link');
    expect(links.map((a) => text(a))).toEqual(['Resumen', 'Planes', 'Ventas', 'Pagos']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#/dashboard', '#/planes', '#/ventas', '#/liquidaciones']);
    expect(within(quick()).getByRole('button', { name: 'Más' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('la barra de abajo marca la pestaña de la sección actual', async () => {
    await renderLoaded({}, '/liquidaciones/liq-1');
    expect(within(quick()).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('href'))).toEqual(['#/liquidaciones']);
  });
});

describe('cuando la agencia cambia dentro de una página', () => {
  it('el marco la vuelve a leer sin navegar: el logo nuevo del perfil se ve en la cuenta', async () => {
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
    // Cada aviso en su propio `act`: así son dos lecturas, no una.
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
    expect(screen.getByText('Comuna 13 Graffiti Tours')).toBeTruthy();
  });
});
