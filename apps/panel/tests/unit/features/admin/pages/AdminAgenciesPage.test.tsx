import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, payoutAccountSummary, TODAY, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/admin/api/admin.api', () => ({
  allAgencies: vi.fn(),
  verifyAgency: vi.fn(),
  rejectAgency: vi.fn(),
  updateValidity: vi.fn(),
  verificationHistory: vi.fn(),
}));
vi.mock('@/features/admin/api/advances.api', () => ({ paidAdvances: vi.fn() }));
vi.mock('@/features/settlements/api/settlements.api', () => ({ payoutAccountSummaries: vi.fn() }));
vi.mock('@/features/auth/model/auth', async () =>
  (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-admin', email: 'admin@diverso.app' }),
);

import {
  updateValidity,
  rejectAgency,
  allAgencies,
  verificationHistory,
  verifyAgency,
} from '@/features/admin/api/admin.api';
import { paidAdvances } from '@/features/admin/api/advances.api';
import { payoutAccountSummaries } from '@/features/settlements/api/settlements.api';
import { rail } from '@/shared/lib/rail';
import { theme } from '@/shared/lib/theme';
import { toast } from '@/shared/lib/toast';
import AdminAgenciesPage from '@/features/admin/pages/AdminAgenciesPage';

// La página vive en /admin dentro de un router en memoria (el menú de cuenta de la barra lee la ruta y navega al salir).
const renderPage = () => renderWithRoute(<AdminAgenciesPage />, { route: '/admin' });

const allMock = vi.mocked(allAgencies);
const verifyMock = vi.mocked(verifyAgency);
const rejectMock = vi.mocked(rejectAgency);
const validityMock = vi.mocked(updateValidity);
const historyMock = vi.mocked(verificationHistory);
const advancesMock = vi.mocked(paidAdvances);
const accountsMock = vi.mocked(payoutAccountSummaries);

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

// El riel contraído y el tema del sistema: lo que las pruebas suponen, fijado aquí y no heredado de otro archivo.
beforeEach(() => {
  theme.set({ preference: 'system', dark: false });
  rail.set({ open: false });
  document.documentElement.classList.remove('dark');
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TODAY);
  advancesMock.mockResolvedValue([]);
  accountsMock.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  toast.set({ message: '' });
  vi.useRealTimers();
  vi.resetAllMocks();
});

/** La lista de agencias (la cola elegida). */
const queue = () => screen.queryByRole('table', { name: 'Agencias' });

/** Nombres de las agencias de la cola a la vista, en orden. */
function names(): string[] {
  const table = queue();
  return table ? within(table).getAllByRole('button').map((b) => text(b)) : [];
}

/** El botón de una agencia de la lista. */
const pick = (name: string) => within(queue()!).getByRole('button', { name });

/** Elige una agencia de la lista y devuelve su ficha. */
async function select(name: string): Promise<HTMLElement> {
  await fireEvent.click(pick(name));
  return fiche(name);
}

/** La ficha de la agencia seleccionada. */
const fiche = (name: string) => screen.getByRole('region', { name });

/** El valor (dd) que acompaña a un término (dt) en la ficha. */
function detail(el: HTMLElement, label: string): string {
  const dt = [...el.querySelectorAll('dt')].find((x) => text(x) === label);
  expect(dt, `dato «${label}»`).toBeTruthy();
  return text(dt!.nextElementSibling);
}

function buttonText(name: string): string {
  return text(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
}

async function openAll() {
  const r = renderPage();
  await screen.findByRole('table', { name: 'Agencias' });
  await fireEvent.click(screen.getByRole('button', { name: /^Todas/ }));
  return r;
}

describe('Admin', () => {
  it('cuenta cada cola y abre en «Por verificar» si hay pendientes, con la primera agencia seleccionada', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByText('Verificación de agencias');
    await screen.findByRole('table', { name: 'Agencias' });

    expect(buttonText('Por verificar')).toBe('Por verificar 1');
    expect(buttonText('RNT por renovar')).toBe('RNT por renovar 3'); // por vencer + sin vigencia + vencida
    expect(buttonText('Verificadas')).toBe('Verificadas 4');
    expect(buttonText('Rechazadas')).toBe('Rechazadas 1');
    expect(buttonText('Todas')).toBe('Todas 6');
    expect(screen.getByRole('button', { name: /^Por verificar/ }).getAttribute('aria-pressed')).toBe('true');
    expect(names()).toEqual(['Pendiente Plan']);
    expect(pick('Pendiente Plan').getAttribute('aria-current')).toBe('true');
    expect(fiche('Pendiente Plan')).toBeTruthy();
    expect(text(queue()!.closest('section')!)).toContain('1 agencia por verificar');
  });

  it('la lista dice agencia, RNT, ciudad, cuándo la enviaron y su estado', async () => {
    allMock.mockResolvedValue([agency({ id: 'p', nombre: 'Pendiente Plan', estado_verificacion: 'pendiente', numero_rnt: '555', created_at: '2026-12-08T15:00:00Z' })]);
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    const table = queue()!;
    expect(within(table).getAllByRole('columnheader').map((h) => text(h))).toEqual(['Agencia', 'RNT', 'Enviada', 'Estado']);
    const row = within(table).getAllByRole('row')[1];
    expect(text(row)).toContain('Pendiente Plan');
    expect(text(row)).toContain('Medellín');
    expect(text(row)).toContain('555');
    expect(text(row)).toContain('8 de diciembre de 2026');
    expect(text(row)).toContain('Pendiente');
  });

  it('«RNT por renovar» lista las verificadas con vigencia vencida, por vencer o ausente, y la ficha dice qué pasa con cada una', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    await fireEvent.click(screen.getByRole('button', { name: /^RNT por renovar/ }));

    expect(names()).toEqual(['Por Vencer', 'Sin Vigencia', 'Ya Vencida']);
    const pills = within(queue()!).getAllByRole('row').slice(1).map((row) => text(row));
    expect(pills[0]).toContain('RNT por vencer');
    expect(pills[1]).toContain('Sin vigencia');
    expect(pills[2]).toContain('RNT vencido');
    expect(detail(fiche('Por Vencer'), 'Vigencia')).toBe('RNT vence en 10 días');
    expect(detail(await select('Sin Vigencia'), 'Vigencia')).toBe('Sin vigencia registrada');
    expect(detail(await select('Ya Vencida'), 'Vigencia')).toBe('RNT vencido hace 5 días');
  });

  it('abre en «RNT por renovar» si no hay pendientes y en «Todas» si tampoco hay qué renovar', async () => {
    allMock.mockResolvedValueOnce([
      agency({ id: 'v', nombre: 'Verde Vigente' }),
      agency({ id: 's', nombre: 'Sin Vigencia', rnt_vigente_hasta: null }),
    ]);
    const first = renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    expect(names()).toEqual(['Sin Vigencia']);
    first.unmount();

    allMock.mockResolvedValueOnce([agency({ id: 'v', nombre: 'Verde Vigente' })]);
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    expect(names()).toEqual(['Verde Vigente']);
  });

  it('busca por nombre, RNT o ciudad dentro de «Todas»', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    await fireEvent.click(screen.getByRole('button', { name: /^Todas/ }));
    const searchInput = screen.getByLabelText('Buscar agencias') as HTMLInputElement;
    expect(searchInput.placeholder).toBe('Nombre, RNT o ciudad');

    await fireEvent.input(searchInput, { target: { value: 'jardín' } });
    expect(names()).toEqual(['Por Vencer']);
    await fireEvent.input(searchInput, { target: { value: '555' } });
    expect(names()).toEqual(['Pendiente Plan']);
    await fireEvent.input(searchInput, { target: { value: 'RECHAZADA' } });
    expect(names()).toEqual(['Rechazada Ltda']);
    expect(fiche('Rechazada Ltda')).toBeTruthy(); // la ficha sigue a la lista
  });

  it('muestra el motivo del rechazo y el vacío de cada cola', async () => {
    allMock.mockResolvedValue(agencies);
    const { container } = renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    await fireEvent.click(screen.getByRole('button', { name: /^Rechazadas/ }));
    expect(text(fiche('Rechazada Ltda'))).toContain('Motivo del rechazo: RNT no coincide');

    await fireEvent.input(screen.getByLabelText('Buscar agencias'), { target: { value: 'zzz' } });
    expect(text(container)).toContain('No hay agencias en esta categoría.');
    expect(queue()).toBeNull();
  });

  it('el menú marca Agencias como la sección activa y enlaza con Dispersiones', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    const sections = screen.getByRole('navigation', { name: 'Menú principal' });
    expect(within(sections).getByRole('link', { name: 'Dispersiones' }).getAttribute('href')).toBe('#/admin/dispersiones');
    expect(within(sections).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('aria-label'))).toEqual(['Agencias']);
    expect(screen.queryByRole('link', { name: 'Dispersiones de prueba' })).toBeNull();
  });

  it('un solo «Modo de prueba» y el cierre de sesión en el riel', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    expect(screen.getAllByText(/Modo de prueba/)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cambiar a modo oscuro' })).toBeTruthy();
  });

  it('si falla la carga muestra el error y deja reintentar', async () => {
    allMock.mockRejectedValueOnce(new Error('sin permisos'));
    allMock.mockResolvedValueOnce(agencies);
    renderPage();
    expect(await screen.findByText('No pudimos cargar las agencias')).toBeTruthy();
    expect(screen.getByText('sin permisos')).toBeTruthy();

    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('table', { name: 'Agencias' })).toBeTruthy();
    expect(screen.queryByText('No pudimos cargar las agencias')).toBeNull();
  });
});

describe('Admin · la ficha de la agencia seleccionada', () => {
  it('muestra sus datos de registro, la descripción y el aviso de revisar el RNT antes de verificar', async () => {
    allMock.mockResolvedValue([
      agency({
        id: 'p',
        nombre: 'Pendiente Plan',
        estado_verificacion: 'pendiente',
        rnt_vigente_hasta: null,
        numero_rnt: '555',
        matricula_camara_comercio: '03312456-1',
        telefono: '+57 604 845 3120',
        email: 'reservas@pendiente.co',
        whatsapp: null,
        descripcion: 'Recorridos por los pueblos patrimonio.',
        created_at: '2026-12-08T15:00:00Z',
      }),
    ]);
    renderPage();
    await screen.findByRole('region', { name: 'Pendiente Plan' });
    const t = fiche('Pendiente Plan');

    expect(detail(t, 'RNT')).toBe('555');
    expect(detail(t, 'Matrícula mercantil')).toBe('03312456-1');
    expect(detail(t, 'Ciudad')).toBe('Medellín');
    expect(detail(t, 'Teléfono')).toBe('+57 604 845 3120');
    expect(detail(t, 'Correo')).toBe('reservas@pendiente.co');
    expect(detail(t, 'WhatsApp')).toBe('—'); // opcional y sin llenar
    expect(detail(t, 'Enviada')).toBe('8 de diciembre de 2026');
    expect(text(t)).toContain('Pendiente'); // la píldora de estado
    expect(within(t).getByRole('heading', { level: 3, name: 'Descripción' }).nextElementSibling!.textContent).toBe(
      'Recorridos por los pueblos patrimonio.',
    );
    expect(text(t)).toContain('Revisa el RNT en el Registro Nacional de Turismo antes de verificar.');
  });

  it('una agencia verificada no repite el aviso de revisar el RNT', async () => {
    allMock.mockResolvedValue([agency({ id: 'v', nombre: 'Verde Vigente', rnt_vigente_hasta: '2026-11-04' })]);
    renderPage();
    await screen.findByRole('region', { name: 'Verde Vigente' });
    expect(text(fiche('Verde Vigente'))).not.toContain('Revisa el RNT');
  });

  it('elegir otra agencia de la lista cambia la ficha y mueve la marca de la elegida', async () => {
    allMock.mockResolvedValue(agencies);
    await openAll();
    expect(fiche('Verde Vigente')).toBeTruthy(); // la primera de «Todas»

    const rejected = await select('Rechazada Ltda');
    expect(text(rejected)).toContain('Motivo del rechazo');
    expect(pick('Rechazada Ltda').getAttribute('aria-current')).toBe('true');
    expect(pick('Verde Vigente').getAttribute('aria-current')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Verde Vigente' })).toBeNull();
  });

  it('elegir otra agencia cierra el formulario que estaba abierto, sin guardar nada', async () => {
    allMock.mockResolvedValue(agencies);
    await openAll();
    await fireEvent.click(within(fiche('Verde Vigente')).getByRole('button', { name: 'Renovar vigencia RNT' }));
    expect(within(fiche('Verde Vigente')).getByLabelText('RNT vigente hasta')).toBeTruthy();

    await select('Pendiente Plan');
    expect(screen.queryByLabelText('RNT vigente hasta')).toBeNull();
    expect(validityMock).not.toHaveBeenCalled();
    // Y al volver, la ficha de la primera está como siempre.
    await select('Verde Vigente');
    expect(screen.queryByLabelText('RNT vigente hasta')).toBeNull();
  });

  it('«Ver historial» muestra los registros de la agencia y «Ocultar historial» los esconde', async () => {
    allMock.mockResolvedValue(agencies);
    historyMock.mockResolvedValue([
      {
        id: 'h1',
        agency_id: 'p',
        accion: 'registrada',
        numero_rnt: '555',
        matricula: '1',
        vigente_hasta: null,
        motivo: null,
        created_at: '2026-10-01T15:00:00Z',
      },
    ]);
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    const t = fiche('Pendiente Plan');
    await fireEvent.click(within(t).getByRole('button', { name: 'Ver historial' }));
    expect(await within(t).findByText('Registro enviado')).toBeTruthy();
    expect(historyMock).toHaveBeenCalledWith('p');
    await fireEvent.click(within(t).getByRole('button', { name: 'Ocultar historial' }));
    expect(within(t).queryByText('Registro enviado')).toBeNull();
  });
});

describe('Admin · acciones sobre una agencia', () => {
  it('cada estado ofrece acciones con nombres llanos', async () => {
    allMock.mockResolvedValue(agencies);
    await openAll();
    const buttonNames = async (name: string) =>
      within(await select(name))
        .getAllByRole('button')
        .map((b) => text(b));

    expect(await buttonNames('Pendiente Plan')).toEqual(['Ver historial', 'Rechazar', 'Verificar agencia']);
    expect(await buttonNames('Verde Vigente')).toEqual(['Ver historial', 'Quitar verificación', 'Renovar vigencia RNT']);
    expect(await buttonNames('Rechazada Ltda')).toEqual(['Ver historial', 'Verificar agencia']);
  });

  it('verificar pide confirmar el contraste del RNT, dice hasta cuándo podrá vender y llama al backend', async () => {
    allMock.mockResolvedValue(agencies);
    verifyMock.mockResolvedValue();
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });

    await fireEvent.click(within(fiche('Pendiente Plan')).getByRole('button', { name: 'Verificar agencia' }));
    const t = fiche('Pendiente Plan');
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

    await fireEvent.click(within(fiche('Verde Vigente')).getByRole('button', { name: 'Quitar verificación' }));
    const t = fiche('Verde Vigente');
    expect(text(t)).toContain('La agencia dejará de vender: sus planes dejan de mostrarse y de recibir reservas. Verá el motivo en su panel.');
    const submitButton = within(t).getByRole('button', { name: 'Quitar verificación' }) as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);

    await fireEvent.input(within(t).getByLabelText(/^Motivo del retiro de la verificación/), { target: { value: '  RNT cancelado en el registro.  ' } });
    expect(submitButton.disabled).toBe(false);
    await fireEvent.click(submitButton);
    await vi.waitFor(() => expect(rejectMock).toHaveBeenCalledWith('v', 'RNT cancelado en el registro.'));
    await vi.waitFor(() => expect(toast.get().message).toBe('Verde Vigente quedó rechazada. Verá el motivo en su panel.'));
  });

  it('rechazar una pendiente pide el motivo y no deja enviar sin él', async () => {
    allMock.mockResolvedValue(agencies);
    rejectMock.mockResolvedValue();
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    await fireEvent.click(within(fiche('Pendiente Plan')).getByRole('button', { name: 'Rechazar' }));
    const t = fiche('Pendiente Plan');
    const submitButton = within(t).getByRole('button', { name: 'Rechazar agencia' }) as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);
    await fireEvent.input(within(t).getByLabelText(/^Motivo del rechazo/), { target: { value: '   ' } });
    expect(submitButton.disabled).toBe(true); // un motivo en blanco no vale
    await fireEvent.input(within(t).getByLabelText(/^Motivo del rechazo/), { target: { value: 'El RNT no existe.' } });
    await fireEvent.click(submitButton);
    await vi.waitFor(() => expect(rejectMock).toHaveBeenCalledWith('p', 'El RNT no existe.'));
  });

  it('cancelar cierra el formulario sin llamar al backend', async () => {
    allMock.mockResolvedValue(agencies);
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    await fireEvent.click(within(fiche('Pendiente Plan')).getByRole('button', { name: 'Rechazar' }));
    expect(text(fiche('Pendiente Plan'))).toContain('La agencia seguirá sin poder publicar planes. Verá el motivo en su panel.');
    await fireEvent.click(within(fiche('Pendiente Plan')).getByRole('button', { name: 'Cancelar' }));
    expect(within(fiche('Pendiente Plan')).queryByRole('button', { name: 'Rechazar agencia' })).toBeNull();
    expect(rejectMock).not.toHaveBeenCalled();
    expect(verifyMock).not.toHaveBeenCalled();
  });

  it('reconsiderar una rechazada dice que se quita el rechazo', async () => {
    allMock.mockResolvedValue(agencies);
    verifyMock.mockResolvedValue();
    await openAll();
    await select('Rechazada Ltda');
    await fireEvent.click(within(fiche('Rechazada Ltda')).getByRole('button', { name: 'Verificar agencia' }));
    const t = fiche('Rechazada Ltda');
    expect(text(t)).toContain('Se quita el rechazo: la agencia podrá publicar planes y vender hasta el 31 de marzo de 2027.');
    await fireEvent.click(within(t).getByRole('checkbox'));
    await fireEvent.click(within(t).getByRole('button', { name: 'Verificar agencia' }));
    await vi.waitFor(() => expect(verifyMock).toHaveBeenCalledWith('r', '2027-03-31'));
  });

  it('renovar la vigencia propone un año más y guarda la fecha', async () => {
    allMock.mockResolvedValue(agencies);
    validityMock.mockResolvedValue();
    await openAll();
    await fireEvent.click(within(fiche('Verde Vigente')).getByRole('button', { name: 'Renovar vigencia RNT' }));
    const t = fiche('Verde Vigente');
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
    await screen.findByRole('table', { name: 'Agencias' });
    await fireEvent.click(within(fiche('Pendiente Plan')).getByRole('button', { name: 'Verificar agencia' }));
    const t = fiche('Pendiente Plan');
    await fireEvent.click(within(t).getByRole('checkbox'));
    await fireEvent.click(within(t).getByRole('button', { name: 'Verificar agencia' }));

    const alert = await within(fiche('Pendiente Plan')).findByRole('alert');
    expect(text(alert)).toContain('sin permisos');
    expect(within(fiche('Pendiente Plan')).getByRole('button', { name: 'Verificar agencia' })).toBeTruthy();
  });
});

describe('Admin · anticipos por agencia', () => {
  const table = () => screen.getByRole('table', { name: 'Anticipos por agencia' });

  it('lista las agencias verificadas con su cuenta para dispersiones («Sin cuenta» si falta) y lo anticipado', async () => {
    allMock.mockResolvedValue(agencies);
    accountsMock.mockResolvedValue([payoutAccountSummary({ agency_id: 'v' })]);
    advancesMock.mockResolvedValue([
      { agencyId: 'v', amount: 1_000_000 },
      { agencyId: 'v', amount: 200_000 },
    ]);
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    await vi.waitFor(() => expect(within(table()).getAllByRole('row')).toHaveLength(5)); // cabecera + 4 verificadas

    expect(within(table()).getAllByRole('columnheader').map((h) => text(h))).toEqual(['Agencia', 'Cuenta para dispersiones', 'Anticipos']);
    const rows = within(table()).getAllByRole('row').slice(1);
    const verde = rows.find((r) => text(r).includes('Verde Vigente'))!;
    expect(text(verde)).toContain('Bancolombia · Ahorros •••• 4321');
    expect(text(verde)).toContain('$ 1.200.000');
    const porVencer = rows.find((r) => text(r).includes('Por Vencer'))!;
    expect(text(porVencer)).toContain('Sin cuenta');
    expect(text(porVencer)).toContain('$ 0');
    expect(rows.some((r) => text(r).includes('Pendiente Plan'))).toBe(false); // solo verificadas
  });

  it('si falla lo dice dentro de la tarjeta, deja reintentar y la cola de agencias sigue a la vista', async () => {
    allMock.mockResolvedValue(agencies);
    advancesMock.mockRejectedValueOnce(new Error('sin permisos')).mockResolvedValueOnce([{ agencyId: 'v', amount: 500_000 }]);
    renderPage();
    await screen.findByRole('table', { name: 'Agencias' });
    const card = await screen.findByRole('region', { name: 'Anticipos por agencia' });
    expect(await within(card).findByRole('alert')).toBeTruthy();
    expect(names()).toEqual(['Pendiente Plan']);

    await fireEvent.click(within(card).getByRole('button', { name: 'Reintentar' }));
    await vi.waitFor(() => expect(text(table())).toContain('$ 500.000'));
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
