import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, TODAY, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/admin/api/admin.api', () => ({
  allAgencies: vi.fn(),
  verifyAgency: vi.fn(),
  rejectAgency: vi.fn(),
  updateValidity: vi.fn(),
  verificationHistory: vi.fn(),
}));
vi.mock('@/features/auth/model/auth', async () =>
  (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-admin', email: 'admin@diverso.app' }),
);

import {
  updateValidity,
  rejectAgency,
  allAgencies,
  verifyAgency,
} from '@/features/admin/api/admin.api';
import { toast } from '@/shared/lib/toast';
import AdminAgenciesPage from '@/features/admin/pages/AdminAgenciesPage';

// La página vive en /admin dentro de un router en memoria (el menú de cuenta de la barra lee la ruta y navega al salir).
const renderPage = () => renderWithRoute(<AdminAgenciesPage />, { route: '/admin' });

const allMock = vi.mocked(allAgencies);
const verifyMock = vi.mocked(verifyAgency);
const rejectMock = vi.mocked(rejectAgency);
const validityMock = vi.mocked(updateValidity);

const agencies = [
  agency({ id: 'v', nombre: 'Verde Vigente' }),
  agency({
    id: 'p',
    nombre: 'Pendiente Plan',
    estado_verificacion: 'pendiente',
    rnt_vigente_hasta: null,
    numero_rnt: '555',
  }),
  agency({ id: 'x', nombre: 'Por Vencer', rnt_vigente_hasta: '2026-11-04', ciudad: 'Jardín' }),
  agency({
    id: 'r',
    nombre: 'Rechazada Ltda',
    estado_verificacion: 'rechazado',
    rnt_vigente_hasta: null,
    motivo_rechazo: 'RNT no coincide',
  }),
  agency({ id: 's', nombre: 'Sin Vigencia', rnt_vigente_hasta: null }),
  agency({ id: 'o', nombre: 'Ya Vencida', rnt_vigente_hasta: '2026-10-20' }),
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TODAY);
});

afterEach(() => {
  cleanup();
  toast.set({ message: '' });
  vi.useRealTimers();
  vi.resetAllMocks();
});

/** Las tarjetas de agencia: los ítems de la página, no los de la barra de pestañas. */
const cards = () => within(screen.getByRole('main')).getAllByRole('listitem');

/** Nombres de las agencias visibles en la lista. */
function names(): string[] {
  return cards().map((li) => text(li.querySelector('.truncate')));
}

/** La tarjeta de una agencia visible. */
function card(name: string): HTMLElement {
  const li = cards().find((x) => text(x.querySelector('.truncate')) === name);
  if (!li) throw new Error(`No hay tarjeta de ${name}`);
  return li;
}

function buttonText(name: string): string {
  return text(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
}

async function openAll() {
  const r = renderPage();
  await screen.findByText('Pendiente Plan');
  await fireEvent.click(screen.getByRole('button', { name: /^Todas/ }));
  return r;
}

describe('Admin', () => {
  it('cuenta cada cola y abre en «Por verificar» si hay pendientes', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByText('Verificación de agencias');
    await screen.findByText('Pendiente Plan');

    expect(buttonText('Por verificar')).toBe('Por verificar 1');
    expect(buttonText('RNT por renovar')).toBe('RNT por renovar 3'); // por vencer + sin vigencia + vencida
    expect(buttonText('Verificadas')).toBe('Verificadas 4');
    expect(buttonText('Rechazadas')).toBe('Rechazadas 1');
    expect(buttonText('Todas')).toBe('Todas 6');
    expect(screen.getByRole('button', { name: /^Por verificar/ }).getAttribute('aria-pressed')).toBe('true');
    expect(names()).toEqual(['Pendiente Plan']);
  });

  it('«RNT por renovar» lista las verificadas con vigencia vencida, por vencer o ausente', async () => {
    allMock.mockResolvedValue(agencies);
    const { container } = renderPage();
    await screen.findByText('Pendiente Plan');
    await fireEvent.click(screen.getByRole('button', { name: /^RNT por renovar/ }));

    expect(names()).toEqual(['Por Vencer', 'Sin Vigencia', 'Ya Vencida']);
    const t = text(container);
    expect(t).toContain('RNT vence en 10 días');
    expect(t).toContain('Sin vigencia registrada');
    expect(t).toContain('RNT vencido hace 5 días');
  });

  it('abre en «RNT por renovar» si no hay pendientes y en «Todas» si tampoco hay qué renovar', async () => {
    allMock.mockResolvedValueOnce([
      agency({ id: 'v', nombre: 'Verde Vigente' }),
      agency({ id: 's', nombre: 'Sin Vigencia', rnt_vigente_hasta: null }),
    ]);
    const first = renderPage();
    await screen.findByText('Sin Vigencia');
    expect(names()).toEqual(['Sin Vigencia']);
    first.unmount();

    allMock.mockResolvedValueOnce([agency({ id: 'v', nombre: 'Verde Vigente' })]);
    renderPage();
    await screen.findByText('Verde Vigente');
    expect(names()).toEqual(['Verde Vigente']);
  });

  it('busca por nombre, RNT o ciudad dentro de «Todas»', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByText('Pendiente Plan');
    await fireEvent.click(screen.getByRole('button', { name: /^Todas/ }));
    const searchInput = screen.getByLabelText('Buscar agencias');

    await fireEvent.input(searchInput, { target: { value: 'jardín' } });
    expect(names()).toEqual(['Por Vencer']);
    await fireEvent.input(searchInput, { target: { value: '555' } });
    expect(names()).toEqual(['Pendiente Plan']);
    await fireEvent.input(searchInput, { target: { value: 'RECHAZADA' } });
    expect(names()).toEqual(['Rechazada Ltda']);
  });

  it('muestra el motivo del rechazo y el vacío de cada cola', async () => {
    allMock.mockResolvedValue(agencies);
    const { container } = renderPage();
    await screen.findByText('Pendiente Plan');
    await fireEvent.click(screen.getByRole('button', { name: /^Rechazadas/ }));
    expect(text(container)).toContain('Motivo del rechazo: RNT no coincide');

    await fireEvent.input(screen.getByLabelText('Buscar agencias'), { target: { value: 'zzz' } });
    expect(text(container)).toContain('No hay agencias en esta categoría.');
  });

  it('la barra marca Agencias como la pestaña activa y enlaza con Dispersiones', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByText('Pendiente Plan');
    const sections = screen.getByRole('navigation', { name: 'Secciones de administración' });
    expect(within(sections).getByRole('link', { name: 'Dispersiones' }).getAttribute('href')).toBe('#/admin/dispersiones');
    expect(within(sections).getAllByRole('link', { current: 'page' }).map((a) => text(a))).toEqual(['Agencias']);
    expect(screen.queryByRole('link', { name: 'Dispersiones de prueba' })).toBeNull();
  });

  it('un solo «Modo de prueba» y el cierre de sesión en el menú de cuenta', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByText('Pendiente Plan');
    expect(screen.getAllByText(/Modo de prueba/)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Cuenta de Administración' }));
    expect(screen.getByText('admin@diverso.app')).toBeTruthy();
    expect(screen.getByRole('radiogroup', { name: 'Tema' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
  });

  it('si falla la carga muestra el error y deja reintentar', async () => {
    allMock.mockRejectedValueOnce(new Error('sin permisos'));
    allMock.mockResolvedValueOnce(agencies);
    renderPage();
    expect(await screen.findByText('No pudimos cargar las agencias')).toBeTruthy();
    expect(screen.getByText('sin permisos')).toBeTruthy();

    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pendiente Plan')).toBeTruthy();
    expect(screen.queryByText('No pudimos cargar las agencias')).toBeNull();
  });
});

describe('Admin · acciones sobre una agencia', () => {
  it('cada estado ofrece acciones con nombres llanos', async () => {
    allMock.mockResolvedValue(agencies);
    await openAll();
    const buttonNames = (name: string) =>
      within(card(name))
        .getAllByRole('button')
        .map((b) => text(b));

    expect(buttonNames('Pendiente Plan')).toEqual(['Ver historial', 'Rechazar', 'Verificar']);
    expect(buttonNames('Verde Vigente')).toEqual(['Ver historial', 'Quitar verificación', 'Renovar vigencia RNT']);
    expect(buttonNames('Rechazada Ltda')).toEqual(['Ver historial', 'Verificar agencia']);
  });

  it('verificar pide confirmar el contraste del RNT, dice hasta cuándo podrá vender y llama al backend', async () => {
    allMock.mockResolvedValue(agencies);
    verifyMock.mockResolvedValue();
    renderPage();
    await screen.findByText('Pendiente Plan');

    await fireEvent.click(within(card('Pendiente Plan')).getByRole('button', { name: 'Verificar' }));
    const t = card('Pendiente Plan');
    expect((within(t).getByLabelText('RNT vigente hasta') as HTMLInputElement).value).toBe('2027-03-31');
    expect(text(t)).toContain('La agencia podrá publicar planes y vender hasta el 31 de marzo de 2027.');
    const submitButton = within(t).getByRole('button', { name: 'Verificar agencia' }) as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true); // falta confirmar el contraste con las fuentes oficiales

    await fireEvent.click(within(t).getByRole('checkbox', { name: /Confirmo que contrasté el RNT 555/ }));
    expect(submitButton.disabled).toBe(false);
    await fireEvent.click(submitButton);
    await vi.waitFor(() => expect(verifyMock).toHaveBeenCalledWith('p', '2027-03-31'));
    await vi.waitFor(() => expect(toast.get().message).toBe('Pendiente Plan verificada hasta el 31 de marzo de 2027.'));
    expect(allMock).toHaveBeenCalledTimes(2); // recarga la cola
  });

  it('quitar la verificación pide el motivo, explica la consecuencia y llama al backend con el motivo recortado', async () => {
    allMock.mockResolvedValue(agencies);
    rejectMock.mockResolvedValue();
    await openAll();

    await fireEvent.click(within(card('Verde Vigente')).getByRole('button', { name: 'Quitar verificación' }));
    const t = card('Verde Vigente');
    expect(text(t)).toContain('La agencia dejará de vender: sus planes dejan de mostrarse y de recibir reservas. Verá el motivo en su panel.');
    const submitButton = within(t).getByRole('button', { name: 'Quitar verificación' }) as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);

    await fireEvent.input(within(t).getByLabelText(/^Motivo del retiro de la verificación/), { target: { value: '  RNT cancelado en el registro.  ' } });
    expect(submitButton.disabled).toBe(false);
    await fireEvent.click(submitButton);
    await vi.waitFor(() => expect(rejectMock).toHaveBeenCalledWith('v', 'RNT cancelado en el registro.'));
    await vi.waitFor(() => expect(toast.get().message).toBe('Verde Vigente quedó rechazada. Verá el motivo en su panel.'));
  });

  it('cancelar cierra el formulario sin llamar al backend', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByText('Pendiente Plan');
    await fireEvent.click(within(card('Pendiente Plan')).getByRole('button', { name: 'Rechazar' }));
    expect(text(card('Pendiente Plan'))).toContain('La agencia seguirá sin poder publicar planes. Verá el motivo en su panel.');
    await fireEvent.click(within(card('Pendiente Plan')).getByRole('button', { name: 'Cancelar' }));
    expect(within(card('Pendiente Plan')).queryByRole('button', { name: 'Rechazar agencia' })).toBeNull();
    expect(rejectMock).not.toHaveBeenCalled();
    expect(verifyMock).not.toHaveBeenCalled();
  });

  it('reconsiderar una rechazada dice que se quita el rechazo', async () => {
    allMock.mockResolvedValue(agencies);
    verifyMock.mockResolvedValue();
    await openAll();
    await fireEvent.click(within(card('Rechazada Ltda')).getByRole('button', { name: 'Verificar agencia' }));
    const t = card('Rechazada Ltda');
    expect(text(t)).toContain('Se quita el rechazo: la agencia podrá publicar planes y vender hasta el 31 de marzo de 2027.');
    await fireEvent.click(within(t).getByRole('checkbox'));
    await fireEvent.click(within(t).getByRole('button', { name: 'Verificar agencia' }));
    await vi.waitFor(() => expect(verifyMock).toHaveBeenCalledWith('r', '2027-03-31'));
  });

  it('renovar la vigencia propone un año más y guarda la fecha', async () => {
    allMock.mockResolvedValue(agencies);
    validityMock.mockResolvedValue();
    await openAll();
    await fireEvent.click(within(card('Verde Vigente')).getByRole('button', { name: 'Renovar vigencia RNT' }));
    const t = card('Verde Vigente');
    expect((within(t).getByLabelText('RNT vigente hasta') as HTMLInputElement).value).toBe('2028-03-31');
    await fireEvent.click(within(t).getByRole('checkbox'));
    await fireEvent.click(within(t).getByRole('button', { name: 'Guardar vigencia' }));
    await vi.waitFor(() => expect(validityMock).toHaveBeenCalledWith('v', '2028-03-31'));
    await vi.waitFor(() => expect(toast.get().message).toBe('Vigencia del RNT de Verde Vigente actualizada.'));
  });

  it('si el servidor rechaza la acción, el error sale como alerta dentro del formulario y este sigue abierto', async () => {
    allMock.mockResolvedValue(agencies);
    verifyMock.mockRejectedValue(new Error('sin permisos'));
    renderPage();
    await screen.findByText('Pendiente Plan');
    await fireEvent.click(within(card('Pendiente Plan')).getByRole('button', { name: 'Verificar' }));
    const t = card('Pendiente Plan');
    await fireEvent.click(within(t).getByRole('checkbox'));
    await fireEvent.click(within(t).getByRole('button', { name: 'Verificar agencia' }));

    const alert = await within(card('Pendiente Plan')).findByRole('alert');
    expect(text(alert)).toContain('sin permisos');
    expect(within(card('Pendiente Plan')).getByRole('button', { name: 'Verificar agencia' })).toBeTruthy();
  });
});

describe('Admin · «Actualizar datos»', () => {
  it('trae las agencias nuevas sin marcadores de carga y no cambia la cola elegida', async () => {
    allMock.mockResolvedValue(agencies);
    await openAll();
    allMock.mockResolvedValue([...agencies, agency({ id: 'n', nombre: 'Nueva Selva', estado_verificacion: 'pendiente', rnt_vigente_hasta: null })]);

    await fireEvent.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    await vi.waitFor(() => expect(toast.get().message).toBe('Datos actualizados.'));
    expect(names()).toContain('Nueva Selva');
    expect(screen.getByRole('button', { name: /^Todas/ }).getAttribute('aria-pressed')).toBe('true');
    expect(buttonText('Por verificar')).toBe('Por verificar 2');
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });

  it('si falla lo avisa y la lista sigue a la vista, sin pantalla de error', async () => {
    allMock.mockResolvedValue(agencies);
    await openAll();
    allMock.mockRejectedValue(new Error('sin red'));

    await fireEvent.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    await vi.waitFor(() => expect(toast.get().message).toBe('No se pudo actualizar. Revisa tu conexión.'));
    expect(names()).toHaveLength(agencies.length);
    expect(screen.queryByText('No pudimos cargar las agencias')).toBeNull();
  });
});
