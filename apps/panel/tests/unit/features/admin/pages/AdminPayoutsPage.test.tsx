import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { agency, payoutAccountSummary, TODAY, settlementItem, settlement, text } from '@tests/fixtures';
import { renderWithRoute } from '@tests/render';

vi.mock('@/features/admin/api/admin.api', () => ({
  allAgencies: vi.fn(),
  allSettlements: vi.fn(),
  generateSettlements: vi.fn(),
  generateAdvances: vi.fn(),
  executeSettlement: vi.fn(),
  blockAdvance: vi.fn(),
}));
vi.mock('@/features/settlements/api/settlements.api', () => ({
  payoutAccountSummaries: vi.fn(),
  settlementDetail: vi.fn(),
}));
vi.mock('@/features/auth/model/auth', async () =>
  (await import('@tests/fake-auth')).fakeAuth({ userId: 'u-admin', email: 'admin@diverso.app' }),
);

import {
  blockAdvance,
  executeSettlement,
  generateAdvances,
  generateSettlements,
  allAgencies,
  allSettlements,
} from '@/features/admin/api/admin.api';
import { payoutAccountSummaries, settlementDetail } from '@/features/settlements/api/settlements.api';
import { rail } from '@/shared/lib/rail';
import { theme } from '@/shared/lib/theme';
import { toast } from '@/shared/lib/toast';
import AdminPayoutsPage from '@/features/admin/pages/AdminPayoutsPage';

// La página vive en /admin/dispersiones dentro de un router en memoria (el menú de cuenta lee la ruta y navega al salir).
const renderPage = () => renderWithRoute(<AdminPayoutsPage />, { route: '/admin/dispersiones' });

const settlementsMock = vi.mocked(allSettlements);
const agenciesMock = vi.mocked(allAgencies);
const accountsMock = vi.mocked(payoutAccountSummaries);
const detailMock = vi.mocked(settlementDetail);
const weekMock = vi.mocked(generateSettlements);
const advancesMock = vi.mocked(generateAdvances);
const executeMock = vi.mocked(executeSettlement);
const blockMock = vi.mocked(blockAdvance);

const eco = agency({ id: 'ag-eco', nombre: 'EcoAndes' });
const graffiti = agency({ id: 'ag-graf', nombre: 'Graffiti Tours', anticipo_bloqueado: true });
const pending = settlement({ id: 'l1', agency_id: 'ag-eco', agencies: { nombre: 'EcoAndes' } });
const withoutAccount = settlement({
  id: 'l2',
  agency_id: 'ag-graf',
  agencies: { nombre: 'Graffiti Tours' },
  monto_a_pagar: 90000,
});
const paid = settlement({
  id: 'l3',
  agency_id: 'ag-eco',
  agencies: { nombre: 'EcoAndes' },
  tipo: 'anticipo',
  estado: 'pagada_prueba',
  referencia_prueba: 'PRUEBA-20260203-ABC',
  monto_a_pagar: 26400,
});

// El riel contraído y el tema del sistema: lo que las pruebas suponen, fijado aquí y no heredado de otro archivo.
beforeEach(() => {
  theme.set({ preference: 'system', dark: false });
  rail.set({ open: false });
  document.documentElement.classList.remove('dark');
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TODAY); // domingo 25-oct-2026
  settlementsMock.mockResolvedValue([pending, withoutAccount, paid]);
  agenciesMock.mockResolvedValue([eco, graffiti]);
  accountsMock.mockResolvedValue([payoutAccountSummary({ agency_id: 'ag-eco' })]);
});

afterEach(() => {
  cleanup();
  toast.set({ message: '' });
  vi.useRealTimers();
  vi.resetAllMocks();
});

/** Nombres de agencia de las tarjetas de liquidación visibles. */
function cards(): string[] {
  return screen
    .getAllByRole('listitem')
    .filter((li) => li.querySelector('dl'))
    .map((li) => text(li.querySelector('.truncate')));
}

const filters = () => screen.getByRole('group', { name: 'Qué liquidaciones ver' });
const advancesTable = () => screen.getByRole('table', { name: 'Anticipos por agencia' });

async function openPage() {
  const r = renderPage();
  await screen.findAllByText('Graffiti Tours');
  return r;
}

describe('AdminDispersiones', () => {
  it('el «Modo de prueba» es el del marco y no se repite en la página; lista las pendientes con su cuenta enmascarada', async () => {
    const { container } = await openPage();
    const t = text(container);
    expect(screen.getAllByText(/Modo de prueba/)).toHaveLength(1);
    expect(screen.getAllByRole('note').map((n) => text(n))).toEqual(['Modo de prueba: los pagos no mueven dinero real.']); // el del marco, no uno de la página
    expect(t).not.toContain('Dispersión de prueba — no se mueve dinero real');
    expect(cards()).toEqual(['EcoAndes', 'Graffiti Tours']);
    expect(t).toContain('Bancolombia · Ahorros •••• 4321');
    expect(t).toContain('Sin cuenta registrada');
    expect(t).not.toContain('PRUEBA-20260203-ABC'); // la pagada no está en «Pendientes»
  });

  it('filtra por estado y cada filtro dice cuántas liquidaciones trae', async () => {
    const { container } = await openPage();
    expect(within(filters()).getAllByRole('button').map((b) => text(b))).toEqual(['Pendientes 2', 'Pagadas (prueba) 1', 'Todas 3']);
    expect(within(filters()).getByRole('button', { name: /^Pendientes/ }).getAttribute('aria-pressed')).toBe('true');

    await fireEvent.click(within(filters()).getByRole('button', { name: /^Pagadas/ }));
    expect(within(filters()).getByRole('button', { name: /^Pagadas/ }).getAttribute('aria-pressed')).toBe('true');
    expect(cards()).toEqual(['EcoAndes']);
    expect(text(container)).toContain('Referencia: PRUEBA-20260203-ABC');
    await fireEvent.click(within(filters()).getByRole('button', { name: /^Todas/ }));
    expect(cards()).toHaveLength(3);
  });

  it('propone la semana pasada y genera sus liquidaciones', async () => {
    weekMock.mockResolvedValue({ periodo_inicio: '2026-10-12', periodo_fin: '2026-10-18', liquidaciones: 2, items: 5 });
    const { container } = await openPage();
    expect((screen.getByLabelText(/^Semana a liquidar/) as HTMLInputElement).value).toBe('2026-10-12');
    expect(text(container)).toContain('Semana del lunes 12 de octubre de 2026 al domingo 18 de octubre de 2026');

    await fireEvent.click(screen.getByRole('button', { name: 'Generar liquidaciones de la semana' }));
    await vi.waitFor(() => expect(weekMock).toHaveBeenCalledWith('2026-10-12'));
    await vi.waitFor(() => expect(toast.get().message).toMatch(/2 liquidaciones con 5 items/));
    expect(settlementsMock).toHaveBeenCalledTimes(2); // recarga la lista
  });

  it('no deja generar una semana que no ha terminado', async () => {
    const { container } = await openPage();
    await fireEvent.input(screen.getByLabelText(/^Semana a liquidar/), { target: { value: '2026-10-22' } });
    expect(text(container)).toContain('Aún no termina');
    const button = screen.getByRole('button', { name: 'Generar liquidaciones de la semana' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true); // el navegador no deja pulsarlo
    expect(weekMock).not.toHaveBeenCalled();

    // Una semana que ya terminó vuelve a habilitarlo.
    await fireEvent.input(screen.getByLabelText(/^Semana a liquidar/), { target: { value: '2026-10-18' } });
    expect((screen.getByRole('button', { name: 'Generar liquidaciones de la semana' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('si el servidor rechaza la semana lo muestra', async () => {
    weekMock.mockRejectedValue(new Error('Esa semana aún no termina'));
    await openPage();
    await fireEvent.click(screen.getByRole('button', { name: 'Generar liquidaciones de la semana' }));
    await vi.waitFor(() => expect(toast.get().message).toBe('Esa semana aún no termina'));
  });

  it('genera los anticipos ahora', async () => {
    advancesMock.mockResolvedValue({ liquidaciones: 1, items: 3 });
    await openPage();
    await fireEvent.click(screen.getByRole('button', { name: 'Generar anticipos ahora' }));
    await vi.waitFor(() => expect(toast.get().message).toMatch(/Anticipos generados: 1 liquidaciones con 3 reservas/));
    // React redibuja después de que el aviso ya salió: se espera a que el botón
    // vuelva a habilitarse antes del segundo clic.
    await vi.waitFor(() =>
      expect((screen.getByRole('button', { name: 'Generar anticipos ahora' }) as HTMLButtonElement).disabled).toBe(false),
    );
    advancesMock.mockResolvedValue({ liquidaciones: 0, items: 0 });
    await fireEvent.click(screen.getByRole('button', { name: 'Generar anticipos ahora' }));
    await vi.waitFor(() => expect(toast.get().message).toBe('No había anticipos nuevos por generar.'));
  });

  it('ejecutar abre una confirmación con el foco dentro y solo al confirmar llama al backend', async () => {
    executeMock.mockResolvedValue({ referencia_prueba: 'PRUEBA-20260209-NEW' });
    const { container } = await openPage();
    const trigger = screen.getAllByRole('button', { name: 'Ejecutar dispersión de prueba' })[0];
    trigger.focus();
    await fireEvent.click(trigger);

    const dialog = screen.getByRole('alertdialog');
    expect(text(dialog)).toContain('Vas a registrar una dispersión de prueba de $ 272.800 a EcoAndes (Bancolombia · Ahorros •••• 4321)');
    expect(text(dialog)).toContain('Dispersión de prueba — no se mueve dinero real');
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(executeMock).not.toHaveBeenCalled();

    await fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(executeMock).not.toHaveBeenCalled();

    await fireEvent.click(screen.getAllByRole('button', { name: 'Ejecutar dispersión de prueba' })[0]);
    await fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirmar dispersión de prueba' }));
    await vi.waitFor(() => expect(executeMock).toHaveBeenCalledWith('l1'));
    await vi.waitFor(() => expect(toast.get().message).toBe('Dispersión de prueba registrada: PRUEBA-20260209-NEW'));
    // React redibuja después de que el aviso ya salió: se espera el cierre.
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(text(container)).not.toContain('Confirmar dispersión de prueba');
  });

  it('Escape cancela la confirmación sin llamar al backend y devuelve el foco a quien la abrió', async () => {
    await openPage();
    const trigger = screen.getAllByRole('button', { name: 'Ejecutar dispersión de prueba' })[0];
    trigger.focus();
    await fireEvent.click(trigger);
    expect(screen.getByRole('alertdialog')).toBeTruthy();

    await fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(executeMock).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);
  });

  it('si la agencia no tiene cuenta, el error del servidor aparece en la confirmación, que sigue abierta', async () => {
    executeMock.mockRejectedValue(new Error('La agencia aún no registró su cuenta para dispersiones.'));
    await openPage();
    await fireEvent.click(screen.getAllByRole('button', { name: 'Ejecutar dispersión de prueba' })[1]); // Graffiti
    const dialog = screen.getByRole('alertdialog');
    expect(text(dialog)).toContain('Sin cuenta registrada');
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar dispersión de prueba' }));
    const alert = await within(dialog).findByRole('alert');
    expect(text(alert)).toBe('La agencia aún no registró su cuenta para dispersiones.');
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(toast.get().message).toBe(''); // el error se queda en el diálogo, no se repite en el aviso
  });

  it('una pendiente con saldo negativo no se puede ejecutar: se compensa sola', async () => {
    settlementsMock.mockResolvedValue([
      settlement({ id: 'neg', agency_id: 'ag-eco', agencies: { nombre: 'EcoAndes' }, monto_a_pagar: -8800 }),
      pending,
    ]);
    const { container } = await openPage();
    expect(screen.getAllByRole('button', { name: 'Ejecutar dispersión de prueba' })).toHaveLength(1);
    expect(text(container)).toContain('Saldo negativo: se descontará automáticamente de la próxima liquidación semanal.');
  });

  it('muestra las compensadas y sin saldo en «Todas», sin botón de ejecutar', async () => {
    settlementsMock.mockResolvedValue([
      settlement({ id: 'c', agency_id: 'ag-eco', agencies: { nombre: 'EcoAndes' }, estado: 'compensada', compensada_en: 'x', monto_a_pagar: -1000 }),
      settlement({ id: 'z', agency_id: 'ag-graf', agencies: { nombre: 'Graffiti Tours' }, estado: 'sin_saldo', monto_a_pagar: 0 }),
    ]);
    const { container } = await openPage();
    await fireEvent.click(within(filters()).getByRole('button', { name: /^Todas/ }));
    const t = text(container);
    expect(t).toContain('Compensada: su saldo se descontó en otra liquidación.');
    expect(t).toContain('Sin saldo por dispersar: los anticipos ya cubrieron este periodo.');
    expect(screen.queryByRole('button', { name: 'Ejecutar dispersión de prueba' })).toBeNull();
  });

  it('las pagadas no ofrecen ejecutar otra vez', async () => {
    await openPage();
    await fireEvent.click(within(filters()).getByRole('button', { name: /^Pagadas/ }));
    expect(screen.queryByRole('button', { name: 'Ejecutar dispersión de prueba' })).toBeNull();
  });

  it('despliega las reservas de una liquidación', async () => {
    detailMock.mockResolvedValue({ ...pending, liquidacion_items: [settlementItem()] });
    await openPage();
    await fireEvent.click(screen.getAllByRole('button', { name: 'Ver reservas' })[0]);
    expect(await screen.findByText('DV-AAAA')).toBeTruthy();
    expect(detailMock).toHaveBeenCalledWith('l1');
    await fireEvent.click(screen.getByRole('button', { name: 'Ocultar reservas' }));
    expect(screen.queryByText('DV-AAAA')).toBeNull();
  });

  it('lista el anticipo de cada agencia verificada en una tabla y lo bloquea o desbloquea', async () => {
    blockMock.mockResolvedValue();
    await openPage();
    expect(within(advancesTable()).getAllByRole('columnheader').map((c) => text(c))).toEqual(['Agencia', 'Cuenta para dispersiones', 'Anticipos']);
    const row = (name: string) => within(advancesTable()).getByRole('row', { name: new RegExp(`^${name}`) });
    expect(text(row('EcoAndes'))).toContain('Habilitados');
    expect(text(row('EcoAndes'))).toContain('Bancolombia · Ahorros •••• 4321');
    expect(text(row('Graffiti Tours'))).toContain('Bloqueados');
    expect(text(row('Graffiti Tours'))).toContain('Sin cuenta registrada');

    await fireEvent.click(within(row('EcoAndes')).getByRole('button', { name: 'Bloquear anticipo' }));
    await vi.waitFor(() => expect(blockMock).toHaveBeenCalledWith('ag-eco', true));
    await vi.waitFor(() => expect(toast.get().message).toBe('Anticipos de EcoAndes bloqueados.'));
    // React redibuja después de que el aviso ya salió: se espera la fila nueva.
    await vi.waitFor(() => expect(text(row('EcoAndes'))).toContain('Bloqueados'));

    await fireEvent.click(within(row('Graffiti Tours')).getByRole('button', { name: 'Desbloquear anticipo' }));
    await vi.waitFor(() => expect(blockMock).toHaveBeenCalledWith('ag-graf', false));
  });

  it('si el servidor rechaza el bloqueo, la agencia conserva su estado y el motivo sale en el aviso', async () => {
    blockMock.mockRejectedValue(new Error('sin permisos'));
    await openPage();
    const row = within(advancesTable()).getByRole('row', { name: /^EcoAndes/ });
    await fireEvent.click(within(row).getByRole('button', { name: 'Bloquear anticipo' }));
    await vi.waitFor(() => expect(toast.get().message).toBe('sin permisos'));
    expect(text(row)).toContain('Habilitados');
  });

  it('el menú marca Dispersiones como la sección activa y enlaza con Agencias', async () => {
    await openPage();
    const sections = screen.getByRole('navigation', { name: 'Menú principal' });
    expect(within(sections).getByRole('link', { name: 'Agencias' }).getAttribute('href')).toBe('#/admin');
    expect(within(sections).getAllByRole('link', { current: 'page' }).map((a) => a.getAttribute('aria-label'))).toEqual(['Dispersiones']);
  });

  it('explica en palabras simples cuándo se generan solas las liquidaciones y los anticipos', async () => {
    const { container } = await openPage();
    const t = text(container);
    expect(t).toContain('Las liquidaciones de la semana se generan solas los lunes por la mañana');
    expect(t).toContain('los anticipos, cada hora');
    expect(t).not.toMatch(/06:00|Bogotá|cron/i);
  });

  it('«Cerrar sesión» y el tema viven en el riel, junto al menú', async () => {
    await openPage();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cambiar a modo oscuro' })).toBeTruthy();
  });

  it('si falla la carga muestra el error y deja reintentar', async () => {
    settlementsMock.mockRejectedValueOnce(new Error('sin permisos'));
    renderPage();
    expect(await screen.findByText('No pudimos cargar las liquidaciones')).toBeTruthy();
    expect(screen.getByText('sin permisos')).toBeTruthy();

    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findAllByText('Graffiti Tours')).toBeTruthy();
    expect(screen.queryByText('No pudimos cargar las liquidaciones')).toBeNull();
  });
});

describe('AdminDispersiones · «Actualizar datos»', () => {
  /** Abre la página y espera a que termine la primera carga (las tarjetas solo se ven después). */
  async function openLoaded() {
    await openPage();
    await vi.waitFor(() => expect(cards()).toEqual(['EcoAndes', 'Graffiti Tours']));
  }

  it('trae las liquidaciones nuevas sin marcadores de carga', async () => {
    await openLoaded();
    settlementsMock.mockResolvedValue([
      pending,
      withoutAccount,
      paid,
      settlement({ id: 'l4', agency_id: 'ag-eco', agencies: { nombre: 'Selva Nueva' } }),
    ]);

    await fireEvent.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    await vi.waitFor(() => expect(toast.get().message).toBe('Datos actualizados.'));
    expect(cards()).toEqual(['EcoAndes', 'Graffiti Tours', 'Selva Nueva']);
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });

  it('si falla lo avisa y se siguen viendo las de antes', async () => {
    await openLoaded();
    settlementsMock.mockRejectedValue(new Error('sin red'));

    await fireEvent.click(screen.getByRole('button', { name: 'Actualizar datos' }));
    await vi.waitFor(() => expect(toast.get().message).toBe('No se pudo actualizar. Revisa tu conexión.'));
    expect(cards()).toEqual(['EcoAndes', 'Graffiti Tours']);
    expect(screen.queryByText('No pudimos cargar las liquidaciones')).toBeNull();
  });
});
