import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { agency, payoutAccountSummary, settlementItem, settlement, text } from '@tests/fixtures';
import type { Settlement, SettlementDetail } from '@/features/settlements/model/settlements';

vi.mock('@/features/agencies/api/agencies.api', () => ({
  myAgency: vi.fn(),
}));
vi.mock('@/features/settlements/api/settlements.api', () => ({
  mySettlements: vi.fn(),
  payoutAccountSummaries: vi.fn(),
  servicesRendered: vi.fn(),
  settlementDetail: vi.fn(),
}));

import {
  payoutAccountSummaries,
  settlementDetail,
  mySettlements,
  servicesRendered,
} from '@/features/settlements/api/settlements.api';
import { myAgency } from '@/features/agencies/api/agencies.api';
import SettlementsPage from '@/features/settlements/pages/SettlementsPage';
import SettlementDetailPage from '@/features/settlements/pages/SettlementDetailPage';
import { refreshAll } from '@/shared/lib/useLiveRefresh';

const myAgencyMock = vi.mocked(myAgency);
const mySettlementsMock = vi.mocked(mySettlements);
const accountsMock = vi.mocked(payoutAccountSummaries);
const servicesMock = vi.mocked(servicesRendered);
const detailMock = vi.mocked(settlementDetail);

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

/** Texto de cada celda de una fila de la tabla. */
const cells = (row: Element) => [...row.querySelectorAll('td')].map((td) => text(td));

const weekly = settlement({ id: 'liq-s' });
const advance = settlement({
  id: 'liq-a',
  tipo: 'anticipo',
  periodo_inicio: '2026-02-04',
  periodo_fin: '2026-02-05',
  monto_bruto: 90000,
  comision: 10800,
  monto_neto: 79200,
  anticipos_descontados: 0,
  monto_a_pagar: 79200,
  estado: 'pagada_prueba',
  referencia_prueba: 'PRUEBA-20260203-ABC123DEF4',
});

/** La liquidación con sus reservas: una de servicio y, con el código de su liquidación, para saber cuál se pidió. */
const detailOf = (l: Settlement, items = [settlementItem({ id: `i-${l.id}`, bookings: { codigo: `DV-${l.id}`, pax: 2, plan_dates: { fecha: '2026-02-04', plans: { titulo: 'Guatapé' } } } })]): SettlementDetail => ({
  ...l,
  liquidacion_items: items,
});

function setup(
  partial: { agency?: ReturnType<typeof agency> | null; accounts?: ReturnType<typeof payoutAccountSummary>[]; services?: number; list?: Settlement[] } = {},
) {
  const list = partial.list ?? [weekly, advance];
  myAgencyMock.mockResolvedValue(partial.agency === undefined ? agency() : partial.agency);
  mySettlementsMock.mockResolvedValue(list);
  accountsMock.mockResolvedValue(partial.accounts ?? [payoutAccountSummary()]);
  servicesMock.mockResolvedValue(partial.services ?? 12);
  detailMock.mockImplementation(async (id) => {
    const found = list.find((l) => l.id === id);
    return found ? detailOf(found) : null;
  });
}

/** Espera a que la lista y el detalle de la elegida estén dibujados. */
async function renderPage() {
  const r = render(<SettlementsPage />);
  await screen.findByRole('link', { name: '2 feb – 8 feb 2026' });
  await screen.findByText('Liquidación semanal · 2 feb – 8 feb 2026');
  return r;
}

describe('Liquidaciones', () => {
  it('lista periodo, tipo, neto, a pagar y estado; el resto de las cuentas va en el detalle', async () => {
    setup();
    const { container } = await renderPage();

    const rows = within(screen.getByRole('region', { name: 'Liquidaciones de la agencia' })).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(cells(rows[0])).toEqual(['2 feb – 8 feb 2026', 'Semanal', '$ 352.000', '$ 272.800', 'Pendiente']);
    expect(cells(rows[1])).toEqual([
      '4 feb – 5 feb 2026', 'Anticipo', '$ 79.200', '$ 79.200', 'Pagada (prueba) PRUEBA-20260203-ABC123DEF4',
    ]);
    const header = [...container.querySelectorAll('thead')[0].querySelectorAll('th')].map((th) => text(th));
    expect(header).toEqual(['Periodo', 'Tipo', 'Neto', 'A pagar', 'Estado']);
  });

  it('no repite el aviso de «Dispersión de prueba» del marco y enlaza la conciliación con Ventas', async () => {
    setup();
    const { container } = await renderPage();
    expect(text(container)).not.toContain('Dispersión de prueba');
    const salesLink = screen.getByRole('link', { name: 'Ventas' });
    expect(salesLink.getAttribute('href')).toBe('#/ventas');
  });

  it('el periodo de cada liquidación es un enlace a su página', async () => {
    setup();
    await renderPage();
    const link = screen.getByRole('link', { name: '2 feb – 8 feb 2026' });
    expect(link.getAttribute('href')).toBe('#/liquidaciones/liq-s');
  });

  it('resume lo pendiente y lo dispersado en prueba en una franja de cifras', async () => {
    setup();
    const { container } = await renderPage();
    const t = text(container);
    expect(t).toContain('Pendiente de dispersar $ 272.800 1 liquidación');
    expect(t).toContain('Dispersado (prueba) $ 79.200 1 liquidación · modo de prueba, sin dinero real');
    expect(container.querySelector('dl.strip')).toBeTruthy();
  });

  it('cada celda lleva su título y el periodo es la principal: en celular la fila pasa a tarjeta sin perder datos', async () => {
    setup();
    await renderPage();
    const list = screen.getByRole('region', { name: 'Liquidaciones de la agencia' });
    const rowCells = [...within(list).getAllByRole('row')[1].querySelectorAll('td')];
    expect(rowCells.map((td) => td.getAttribute('data-th'))).toEqual(['Periodo', 'Tipo', 'Neto', 'A pagar', 'Estado']);
    expect(rowCells.map((td) => td.hasAttribute('data-primary'))).toEqual([true, false, false, false, false]);
    expect(rowCells[0].querySelector('a')!.getAttribute('href')).toBe('#/liquidaciones/liq-s');
  });

  it('muestra la cuenta de destino solo con los 4 últimos dígitos y su titular, con «Cambiar cuenta»', async () => {
    setup();
    await renderPage();
    const card = screen.getByRole('region', { name: 'Cuenta de destino' });
    expect(text(card)).toContain('Bancolombia · Ahorros •••• 4321');
    expect(text(card)).toContain('EcoAndes SAS');
    expect(within(card).getByRole('link', { name: 'Cambiar cuenta' }).getAttribute('href')).toBe('#/cuenta-dispersiones');
  });

  it('sin cuenta registrada invita a registrarla', async () => {
    setup({ accounts: [] });
    const { container } = await renderPage();
    expect(text(container)).toContain('Aún no registras tu cuenta para dispersiones');
    expect(screen.getByRole('link', { name: 'Registrarla' }).getAttribute('href')).toBe('#/cuenta-dispersiones');
    expect(screen.queryByRole('link', { name: 'Cambiar cuenta' })).toBeNull();
  });

  it('explica el anticipo según los servicios prestados y el bloqueo', async () => {
    setup({ services: 7 });
    const a = await renderPage();
    expect(text(a.container)).toContain('se habilita con 10 servicios prestados; llevas 7');
    a.unmount();

    setup({ services: 12 });
    const b = await renderPage();
    expect(text(b.container)).toContain('Recibes un anticipo del 30 % del neto 48 horas antes de cada salida (12 servicios prestados)');
    b.unmount();

    setup({ agency: agency({ anticipo_bloqueado: true }) });
    const c = await renderPage();
    expect(text(c.container)).toContain('Tus anticipos están bloqueados');
  });

  it('en la lista, una negativa pendiente y una compensada se leen sin ambigüedad', async () => {
    const list = [
      settlement({ id: 'neg', periodo_inicio: '2026-02-09', periodo_fin: '2026-02-15', monto_a_pagar: -8800 }),
      settlement({ id: 'comp', estado: 'compensada', compensada_en: 'neg', monto_a_pagar: -1000 }),
      settlement({ id: 'cero', estado: 'sin_saldo', monto_a_pagar: 0, periodo_inicio: '2026-01-26', periodo_fin: '2026-02-01' }),
    ];
    setup({ list });
    const { container } = render(<SettlementsPage />);
    await screen.findByRole('link', { name: '9 feb – 15 feb 2026' });
    const rows = within(screen.getByRole('region', { name: 'Liquidaciones de la agencia' })).getAllByRole('row').slice(1);
    expect(rows.map((f) => cells(f).at(-1))).toEqual([
      'Pendiente Se descontará de la próxima semanal',
      'Compensada',
      'Sin saldo',
    ]);
    // el total pendiente es neto: la negativa resta; compensada y sin saldo no cuentan
    expect(text(container)).toContain('Pendiente de dispersar -$ 8.800');
  });

  it('sin liquidaciones muestra el estado vacío y no pide ningún detalle', async () => {
    setup({ list: [] });
    render(<SettlementsPage />);
    expect(await screen.findByText('Aún no hay liquidaciones')).toBeTruthy();
    expect(detailMock).not.toHaveBeenCalled();
  });

  it('sin agencia lo dice', async () => {
    setup({ agency: null });
    render(<SettlementsPage />);
    expect(await screen.findByText('Aún no tienes agencia')).toBeTruthy();
    expect(mySettlementsMock).not.toHaveBeenCalled();
  });

  it('si falla la carga muestra el error', async () => {
    myAgencyMock.mockRejectedValue(new Error('sin red'));
    render(<SettlementsPage />);
    expect(await screen.findByText('Sin conexión')).toBeTruthy();
    expect(screen.getByText('sin red')).toBeTruthy();
  });
});

describe('Liquidaciones · lista y detalle lado a lado', () => {
  const rowsOf = () => within(screen.getByRole('region', { name: 'Liquidaciones de la agencia' })).getAllByRole('row').slice(1);

  it('abre con el detalle de la pendiente con saldo por pagar, marcada en la lista', async () => {
    setup({ list: [advance, weekly] });
    render(<SettlementsPage />);
    await screen.findByText('Liquidación semanal · 2 feb – 8 feb 2026');
    expect(detailMock).toHaveBeenCalledTimes(1);
    expect(detailMock).toHaveBeenCalledWith('liq-s');
    const current = within(rowsOf()[1]).getByRole('link');
    expect(current.getAttribute('aria-current')).toBe('true');
    expect(within(rowsOf()[0]).getByRole('link').getAttribute('aria-current')).toBeNull();
  });

  it('sin pendientes con saldo, abre con la primera de la lista', async () => {
    setup({ list: [advance] });
    render(<SettlementsPage />);
    await screen.findByText('Liquidación anticipo · 4 feb – 5 feb 2026');
    expect(detailMock).toHaveBeenCalledWith('liq-a');
  });

  it('elegir otra liquidación en la lista cambia el detalle sin salir de la página', async () => {
    setup();
    await renderPage();
    const link = screen.getByRole('link', { name: '4 feb – 5 feb 2026' });
    await act(async () => {
      fireEvent.click(link);
    });
    await screen.findByText('Liquidación anticipo · 4 feb – 5 feb 2026');
    expect(detailMock).toHaveBeenLastCalledWith('liq-a');
    expect(link.getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('link', { name: '2 feb – 8 feb 2026' }).getAttribute('aria-current')).toBeNull();
    // Mientras se elige, la página sigue en su sitio: ni marcadores de página ni nueva carga de la lista.
    expect(mySettlementsMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: 'Liquidaciones' })).toBeTruthy();
  });

  it('el detalle muestra bruto, comisión, neto, anticipos ya entregados y a pagar, y las reservas con sus totales', async () => {
    setup();
    await renderPage();
    const pane = screen.getByRole('region', { name: 'Liquidación semanal · 2 feb – 8 feb 2026' });
    const t = text(pane);
    expect(t).toContain('Bruto $ 400.000');
    expect(t).toContain('Comisión − $ 48.000');
    expect(t).toContain('Neto $ 352.000');
    expect(t).toContain('Anticipos ya entregados − $ 79.200');
    expect(t).toContain('A pagar $ 272.800');
    expect(within(pane).getByRole('heading', { name: 'Detalle por reserva' })).toBeTruthy();
    expect(within(pane).getByText('Pendiente')).toBeTruthy();
    const body = within(pane).getAllByRole('row').slice(1);
    expect(cells(body[0])[0]).toMatch(/^DV-liq-s .*4 de feb · Servicio$/);
    expect(cells(body[0]).slice(2)).toEqual(['$ 100.000', '$ 12.000', '$ 88.000']);
    expect(text(body.at(-1)!)).toContain('Total · 1 reserva');
  });

  it('una liquidación ya dispersada muestra su referencia', async () => {
    setup({ list: [advance] });
    render(<SettlementsPage />);
    const pane = await screen.findByRole('region', { name: 'Liquidación anticipo · 4 feb – 5 feb 2026' });
    expect(text(pane)).toContain('Referencia: PRUEBA-20260203-ABC123DEF4');
    expect(text(pane)).toContain('Pagada (prueba)');
  });

  it('una compensada enlaza con la que absorbió su saldo y, al pulsarlo, la elige en la lista', async () => {
    const absorbing = settlement({ id: 'liq-n', periodo_inicio: '2026-02-09', periodo_fin: '2026-02-15' });
    const compensated = settlement({ id: 'liq-c', estado: 'compensada', compensada_en: 'liq-n', monto_a_pagar: -8800 });
    setup({ list: [compensated, absorbing] });
    render(<SettlementsPage />);
    // Abre con la primera pendiente con saldo: la que absorbió.
    await screen.findByText('Liquidación semanal · 9 feb – 15 feb 2026');
    await act(async () => {
      fireEvent.click(screen.getByRole('link', { name: '2 feb – 8 feb 2026' }));
    });
    const pane = await screen.findByRole('region', { name: 'Liquidación semanal · 2 feb – 8 feb 2026' });
    expect(text(pane)).toContain('Compensada: su saldo se descontó en otra liquidación.');
    const link = within(pane).getByRole('link', { name: 'Ver la liquidación que la absorbió' });
    expect(link.getAttribute('href')).toBe('#/liquidaciones/liq-n');

    await act(async () => {
      fireEvent.click(link);
    });
    await screen.findByText('Liquidación semanal · 9 feb – 15 feb 2026');
    expect(detailMock).toHaveBeenLastCalledWith('liq-n');
  });

  it('si el detalle de la elegida no existe o falla, lo dice en su lugar y la lista sigue a la vista', async () => {
    setup();
    detailMock.mockResolvedValueOnce(null);
    render(<SettlementsPage />);
    expect(await screen.findByText('No encontramos esta liquidación')).toBeTruthy();
    expect(screen.getByRole('link', { name: '2 feb – 8 feb 2026' })).toBeTruthy();
    cleanup();

    setup();
    detailMock.mockRejectedValueOnce(new Error('sin permisos'));
    render(<SettlementsPage />);
    expect(await screen.findByText('sin permisos')).toBeTruthy();
    expect(screen.getByRole('link', { name: '2 feb – 8 feb 2026' })).toBeTruthy();
  });

  it('con más de 8 liquidaciones pagina la lista, sin tocar el detalle', async () => {
    const many = Array.from({ length: 10 }, (_, i) =>
      settlement({ id: `liq-${i}`, estado: 'pagada_prueba', periodo_inicio: `2026-01-${String(i + 10).padStart(2, '0')}`, periodo_fin: `2026-01-${String(i + 10).padStart(2, '0')}` }),
    );
    setup({ list: many });
    render(<SettlementsPage />);
    await screen.findByText('Liquidación semanal · 10 ene 2026');
    expect(rowsOf()).toHaveLength(8);
    const pager = screen.getByRole('navigation', { name: 'Páginas' });
    expect(text(pager)).toContain('1–8 de 10');
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(rowsOf()).toHaveLength(2);
    expect(text(pager)).toContain('9–10 de 10');
    expect(detailMock).toHaveBeenCalledTimes(1);
  });
});

describe('LiquidacionDetalle', () => {
  const detail = {
    ...weekly,
    liquidacion_items: [
      settlementItem({ id: 'i1' }),
      settlementItem({
        id: 'i2',
        booking_id: 'bk-2',
        tipo: 'ajuste',
        monto_bruto: -24000,
        comision: -2880,
        monto_neto: -21120,
        bookings: { codigo: 'DV-BBBB', pax: 1, plan_dates: { fecha: '2026-02-04', plans: { titulo: 'Jardín' } } },
      }),
    ],
  };

  it('muestra las cifras de la liquidación y los items con su concepto', async () => {
    detailMock.mockResolvedValue(detail);
    const { container } = render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    const t = text(container);
    expect(detailMock).toHaveBeenCalledWith('liq-s');
    expect(t).toContain('Liquidación semanal · 2 feb – 8 feb 2026');
    expect(t).not.toContain('Dispersión de prueba');
    expect(t).not.toContain('Modo de prueba');
    expect(t).toContain('Bruto $ 400.000');
    expect(t).toContain('Comisión − $ 48.000');
    expect(t).toContain('Neto $ 352.000');
    expect(t).toContain('Anticipos ya entregados − $ 79.200');
    expect(t).toContain('A pagar $ 272.800');
    expect(t).not.toContain('descontados');

    const rows = screen.getAllByRole('row').slice(1, 3);
    const [a, b] = rows.map(cells);
    expect(a[0]).toMatch(/^DV-AAAA .*4 de feb · Servicio$/);
    expect(a.slice(1)).toEqual(['Guatapé', '$ 100.000', '$ 12.000', '$ 88.000']);
    expect(b[0]).toMatch(/^DV-BBBB .*4 de feb · Ajuste por reembolso$/);
    expect(b.slice(1)).toEqual(['Jardín', '-$ 24.000', '-$ 2.880', '-$ 21.120']);
  });

  it('cierra la tabla con los totales de las reservas', async () => {
    detailMock.mockResolvedValue(detail);
    render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    const footer = screen.getAllByRole('row').at(-1)!;
    expect(text(footer)).toBe('Total · 2 reservas $ 76.000 $ 9.120 $ 66.880');
  });

  it('explica en una línea cada concepto especial, y solo los que aparecen en la liquidación', async () => {
    detailMock.mockResolvedValue(detail);
    const a = render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    const t = text(a.container);
    expect(t).toContain('Ajuste por reembolso: devuelve un anticipo que el reembolso dejó sin respaldo.');
    expect(t).not.toContain('Retención por cancelación:');
    expect(t).not.toContain('Saldo de liquidación anterior:');
    expect(t).not.toContain('Bruto − comisión = neto');
    a.unmount();

    detailMock.mockResolvedValue({
      ...weekly,
      liquidacion_items: [
        settlementItem({ id: 'r1', tipo: 'retencion' }),
        settlementItem({ id: 's1', booking_id: null as unknown as string, tipo: 'saldo_anterior', bookings: null }),
      ],
    });
    const b = render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    const u = text(b.container);
    expect(u).toContain('Retención por cancelación: lo que no se reembolsó al viajero por la cancelación, menos la comisión.');
    expect(u).toContain('Saldo de liquidación anterior: absorbe una liquidación que quedó en cero o negativa.');
    expect(u).not.toContain('Ajuste por reembolso:');
  });

  it('una liquidación ya ejecutada muestra su referencia', async () => {
    detailMock.mockResolvedValue({ ...detail, estado: 'pagada_prueba', referencia_prueba: 'PRUEBA-20260209-XYZ' });
    const { container } = render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    expect(text(container)).toContain('Referencia: PRUEBA-20260209-XYZ');
    expect(text(container)).toContain('Pagada (prueba)');
  });

  it('enlaza de vuelta a Liquidaciones', async () => {
    detailMock.mockResolvedValue(detail);
    render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    expect(screen.getByRole('link', { name: 'Liquidaciones' }).getAttribute('href')).toBe('#/liquidaciones');
  });

  it('muestra la retención por cancelación y el saldo de la liquidación anterior', async () => {
    detailMock.mockResolvedValue({
      ...weekly,
      monto_neto: 79200,
      anticipos_descontados: 0,
      monto_a_pagar: 79200,
      liquidacion_items: [
        settlementItem({
          id: 'r1',
          tipo: 'retencion',
          monto_bruto: 50000,
          comision: 6000,
          monto_neto: 44000,
          bookings: { codigo: 'DV-CCCC', pax: 2, plan_dates: { fecha: '2026-02-04', plans: { titulo: 'Jardín' } } },
        }),
        settlementItem({
          id: 's1',
          booking_id: null as unknown as string,
          tipo: 'saldo_anterior',
          monto_bruto: -8800,
          comision: 0,
          monto_neto: -8800,
          bookings: null,
        }),
      ],
    });
    render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText(/^DV-CCCC/);
    const [retention, balance] = screen.getAllByRole('row').slice(1, 3).map(cells);
    expect(retention[0]).toMatch(/^DV-CCCC .*4 de feb · Retención por cancelación$/);
    expect(retention.slice(1)).toEqual(['Jardín', '$ 50.000', '$ 6.000', '$ 44.000']);
    expect(balance).toEqual(['— Saldo de liquidación anterior', '—', '-$ 8.800', '$ 0', '-$ 8.800']);
  });

  it('una liquidación compensada enlaza con la que absorbió su saldo', async () => {
    detailMock.mockResolvedValue({
      ...weekly,
      estado: 'compensada',
      compensada_en: 'liq-nueva',
      monto_a_pagar: -8800,
      liquidacion_items: [settlementItem()],
    });
    const { container } = render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    expect(text(container)).toContain('Compensada: su saldo se descontó en otra liquidación.');
    expect(text(container)).toContain('Compensada');
    const link = screen.getByRole('link', { name: 'Ver la liquidación que la absorbió' });
    expect(link.getAttribute('href')).toBe('#/liquidaciones/liq-nueva');
  });

  it('una liquidación pendiente con saldo negativo avisa que se descontará de la próxima', async () => {
    detailMock.mockResolvedValue({ ...weekly, monto_a_pagar: -8800, liquidacion_items: [settlementItem()] });
    const { container } = render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    expect(text(container)).toContain('Saldo negativo: se descontará automáticamente de la próxima liquidación semanal.');
  });

  it('una liquidación sin saldo lo explica', async () => {
    detailMock.mockResolvedValue({ ...weekly, estado: 'sin_saldo', monto_a_pagar: 0, liquidacion_items: [settlementItem()] });
    const { container } = render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    expect(text(container)).toContain('Sin saldo por dispersar: los anticipos ya cubrieron este periodo.');
    expect(text(container)).toContain('Sin saldo');
  });

  it('una liquidación normal no muestra notas de saldo', async () => {
    detailMock.mockResolvedValue({ ...weekly, liquidacion_items: [settlementItem()] });
    const { container } = render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    expect(text(container)).not.toContain('Saldo negativo');
    expect(text(container)).not.toContain('Sin saldo por dispersar');
    expect(screen.queryByRole('link', { name: 'Ver la liquidación que la absorbió' })).toBeNull();
  });

  it('si no existe (o no es de la agencia) lo dice', async () => {
    detailMock.mockResolvedValue(null);
    render(<SettlementDetailPage id="otra" />);
    expect(await screen.findByText('No encontramos esta liquidación')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Volver a Liquidaciones' }).getAttribute('href')).toBe('#/liquidaciones');
  });

  it('si falla la carga muestra el error', async () => {
    detailMock.mockRejectedValue(new Error('sin permisos'));
    render(<SettlementDetailPage id="x" />);
    expect(await screen.findByText('sin permisos')).toBeTruthy();
  });
});

describe('Detalle · reservas de la liquidación', () => {
  it('las reservas van en una tabla con cabeceras en español corriente y cada celda con su título (en celular, tarjeta)', async () => {
    detailMock.mockResolvedValue({ ...weekly, liquidacion_items: [settlementItem({ id: 'a' })] });
    const { container } = render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    expect([...container.querySelectorAll('th')].filter((th) => th.getAttribute('scope') === 'col').map((th) => text(th))).toEqual([
      'Reserva', 'Plan', 'Bruto', 'Comisión', 'Neto',
    ]);
    const rowCells = [...screen.getAllByRole('row')[1].querySelectorAll('td')];
    expect(rowCells.map((td) => td.getAttribute('data-th'))).toEqual(['Reserva', 'Plan', 'Bruto', 'Comisión', 'Neto']);
    expect(rowCells[0].hasAttribute('data-primary')).toBe(true);
  });

  it('un ajuste o un neto negativo se marca en la tinta de urgencia', async () => {
    detailMock.mockResolvedValue({
      ...weekly,
      liquidacion_items: [
        settlementItem({ id: 'a' }),
        settlementItem({
          id: 'b',
          tipo: 'ajuste',
          monto_bruto: -24000,
          comision: -2880,
          monto_neto: -21120,
          bookings: { codigo: 'DV-BBBB', pax: 1, plan_dates: { fecha: '2026-02-05', plans: { titulo: 'Jardín' } } },
        }),
      ],
    });
    render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    const [a, b] = screen.getAllByRole('row').slice(1);
    expect(a.innerHTML).not.toContain('text-bad');
    expect(b.innerHTML).toContain('text-bad');
  });

  it('sin reservas lo dice con palabras corrientes', async () => {
    detailMock.mockResolvedValue({ ...weekly, liquidacion_items: [] });
    render(<SettlementDetailPage id="liq-s" />);
    expect(await screen.findByText('Sin reservas')).toBeTruthy();
  });
});

describe('Liquidaciones · «Actualizar datos»', () => {
  it('trae las liquidaciones nuevas y el detalle de la elegida, sin marcadores de carga', async () => {
    setup();
    await renderPage();
    const newer = settlement({ id: 'liq-n', periodo_inicio: '2026-02-09', periodo_fin: '2026-02-15' });
    mySettlementsMock.mockResolvedValue([weekly, advance, newer]);

    await act(async () => {
      // La lista y el detalle de la elegida se vuelven a pedir.
      await expect(refreshAll()).resolves.toEqual({ total: 2, failed: 0 });
    });
    expect(screen.getByText('9 feb – 15 feb 2026')).toBeTruthy();
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });

  it('si falla lo avisa (la recarga se rechaza) y se siguen viendo las de antes', async () => {
    setup();
    await renderPage();
    mySettlementsMock.mockRejectedValue(new Error('sin red'));

    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 2, failed: 1 });
    });
    expect(screen.getByText('2 feb – 8 feb 2026')).toBeTruthy();
    expect(screen.queryByText('Sin conexión')).toBeNull();
  });

  it('tras un error de carga, una recarga que funciona muestra las liquidaciones', async () => {
    setup();
    myAgencyMock.mockRejectedValueOnce(new Error('sin red'));
    render(<SettlementsPage />);
    await screen.findByText('Sin conexión');

    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(screen.getByText('2 feb – 8 feb 2026')).toBeTruthy();
    expect(screen.queryByText('Sin conexión')).toBeNull();
  });
});

describe('LiquidacionDetalle · «Actualizar datos»', () => {
  it('trae el estado nuevo de la liquidación sin marcadores; si falla, se sigue viendo el de antes', async () => {
    detailMock.mockResolvedValue({ ...weekly, liquidacion_items: [settlementItem({ id: 'i1' })] });
    const { container } = render(<SettlementDetailPage id="liq-s" />);
    await screen.findByText('DV-AAAA');
    expect(text(container)).not.toContain('PRUEBA-20260210-XYZ');

    detailMock.mockResolvedValue({
      ...weekly,
      estado: 'pagada_prueba',
      referencia_prueba: 'PRUEBA-20260210-XYZ',
      liquidacion_items: [settlementItem({ id: 'i1' })],
    });
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(text(container)).toContain('PRUEBA-20260210-XYZ');
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();

    detailMock.mockRejectedValue(new Error('sin red'));
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 1 });
    });
    expect(text(container)).toContain('PRUEBA-20260210-XYZ');
    expect(screen.queryByText('Sin conexión')).toBeNull();
  });
});
