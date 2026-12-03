import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { agency, payoutAccountSummary, settlementItem, settlement, text } from '@tests/fixtures';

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

function setup(partial: { agency?: ReturnType<typeof agency> | null; accounts?: ReturnType<typeof payoutAccountSummary>[]; services?: number } = {}) {
  myAgencyMock.mockResolvedValue(partial.agency === undefined ? agency() : partial.agency);
  mySettlementsMock.mockResolvedValue([weekly, advance]);
  accountsMock.mockResolvedValue(partial.accounts ?? [payoutAccountSummary()]);
  servicesMock.mockResolvedValue(partial.services ?? 12);
}

describe('Liquidaciones', () => {
  it('lista periodo, tipo, bruto, comisión, neto, anticipos descontados, a pagar y estado', async () => {
    setup();
    const { container } = render(<SettlementsPage />);
    await screen.findByRole('heading', { name: 'Liquidaciones' });
    await screen.findByText('2 feb – 8 feb 2026');

    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(cells(rows[0])).toEqual([
      '2 feb – 8 feb 2026', 'Semanal', '$ 400.000', '- $ 48.000', '$ 352.000', '$ 79.200', '$ 272.800', 'Pendiente',
    ]);
    expect(cells(rows[1])).toEqual([
      '4 feb – 5 feb 2026', 'Anticipo', '$ 90.000', '- $ 10.800', '$ 79.200', '$ 0', '$ 79.200',
      'Pagada (prueba) PRUEBA-20260203-ABC123DEF4',
    ]);
    const header = [...container.querySelectorAll('th')].map((th) => text(th));
    expect(header).toEqual([
      'Periodo', 'Tipo', 'Bruto', 'Comisión', 'Neto', 'Anticipos ya entregados', 'A pagar', 'Estado',
    ]);
  });

  it('no repite el aviso de «Modo de prueba» del marco y enlaza la conciliación con Ventas', async () => {
    setup();
    const { container } = render(<SettlementsPage />);
    await screen.findByText('2 feb – 8 feb 2026');
    expect(text(container)).not.toContain('Dispersión de prueba');
    expect(text(container)).not.toContain('Modo de prueba');
    const salesLink = screen.getByRole('link', { name: 'Ventas' });
    expect(salesLink.getAttribute('href')).toBe('#/ventas');
  });

  it('el detalle de cada periodo enlaza a su liquidación', async () => {
    setup();
    render(<SettlementsPage />);
    const link = await screen.findByRole('link', { name: '2 feb – 8 feb 2026' });
    expect(link.getAttribute('href')).toBe('#/liquidaciones/liq-s');
  });

  it('resume lo pendiente y lo dispersado en prueba en una franja de cifras', async () => {
    setup();
    const { container } = render(<SettlementsPage />);
    await screen.findByText('2 feb – 8 feb 2026');
    const t = text(container);
    expect(t).toContain('Pendiente de dispersar $ 272.800');
    expect(t).toContain('Dispersado (prueba) $ 79.200');
    expect(container.querySelector('dl.strip')).toBeTruthy();
  });

  it('cada celda lleva su título y el periodo es la principal: en celular la fila pasa a tarjeta sin perder datos', async () => {
    setup();
    render(<SettlementsPage />);
    await screen.findByText('2 feb – 8 feb 2026');
    const rowCells = [...screen.getAllByRole('row')[1].querySelectorAll('td')];
    expect(rowCells.map((td) => td.getAttribute('data-th'))).toEqual([
      'Periodo', 'Tipo', 'Bruto', 'Comisión', 'Neto', 'Anticipos ya entregados', 'A pagar', 'Estado',
    ]);
    expect(rowCells.map((td) => td.hasAttribute('data-primary'))).toEqual([true, false, false, false, false, false, false, false]);
    expect(rowCells[0].querySelector('a')!.getAttribute('href')).toBe('#/liquidaciones/liq-s');
  });

  it('muestra la cuenta solo con los 4 últimos dígitos', async () => {
    setup();
    const { container } = render(<SettlementsPage />);
    await screen.findByText('2 feb – 8 feb 2026');
    const t = text(container);
    expect(t).toContain('Cuenta para dispersiones: Bancolombia · Ahorros •••• 4321');
    expect(screen.getByRole('link', { name: 'Cambiar' }).getAttribute('href')).toBe('#/cuenta-dispersiones');
  });

  it('sin cuenta registrada invita a registrarla', async () => {
    setup({ accounts: [] });
    const { container } = render(<SettlementsPage />);
    await screen.findByText('2 feb – 8 feb 2026');
    expect(text(container)).toContain('Aún no registras tu cuenta para dispersiones');
    expect(screen.getByRole('link', { name: 'Registrarla' }).getAttribute('href')).toBe('#/cuenta-dispersiones');
  });

  it('explica el anticipo según los servicios prestados y el bloqueo', async () => {
    setup({ services: 7 });
    const a = render(<SettlementsPage />);
    await screen.findByText('2 feb – 8 feb 2026');
    expect(text(a.container)).toContain('se habilita con 10 servicios prestados; llevas 7');
    a.unmount();

    setup({ services: 12 });
    const b = render(<SettlementsPage />);
    await screen.findByText('2 feb – 8 feb 2026');
    expect(text(b.container)).toContain('Recibes un anticipo del 30 % del neto 48 horas antes de cada salida (12 servicios prestados)');
    b.unmount();

    setup({ agency: agency({ anticipo_bloqueado: true }) });
    const c = render(<SettlementsPage />);
    await screen.findByText('2 feb – 8 feb 2026');
    expect(text(c.container)).toContain('Tus anticipos están bloqueados');
  });

  it('en la lista, una negativa pendiente y una compensada se leen sin ambigüedad', async () => {
    setup();
    mySettlementsMock.mockResolvedValue([
      settlement({ id: 'neg', periodo_inicio: '2026-02-09', periodo_fin: '2026-02-15', monto_a_pagar: -8800 }),
      settlement({ id: 'comp', estado: 'compensada', compensada_en: 'neg', monto_a_pagar: -1000 }),
      settlement({ id: 'cero', estado: 'sin_saldo', monto_a_pagar: 0, periodo_inicio: '2026-01-26', periodo_fin: '2026-02-01' }),
    ]);
    const { container } = render(<SettlementsPage />);
    await screen.findByText('9 feb – 15 feb 2026');
    const statuses = screen.getAllByRole('row').slice(1).map((f) => cells(f).at(-1));
    expect(statuses).toEqual([
      'Pendiente Se descontará de la próxima semanal',
      'Compensada',
      'Sin saldo',
    ]);
    // el total pendiente es neto: la negativa resta; compensada y sin saldo no cuentan
    expect(text(container)).toContain('Pendiente de dispersar -$ 8.800');
  });

  it('sin liquidaciones muestra el estado vacío', async () => {
    setup();
    mySettlementsMock.mockResolvedValue([]);
    render(<SettlementsPage />);
    expect(await screen.findByText('Aún no hay liquidaciones')).toBeTruthy();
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
    expect(container.querySelector('dl.strip')).toBeTruthy();
    expect(t).toContain('Bruto $ 400.000');
    expect(t).toContain('Comisión $ 48.000');
    expect(t).toContain('Neto $ 352.000');
    expect(t).toContain('Anticipos ya entregados $ 79.200');
    expect(t).toContain('A pagar $ 272.800');
    expect(t).not.toContain('descontados');

    const rows = screen.getAllByRole('row').slice(1);
    const [a, b] = rows.map(cells);
    expect([a[0], a[1], ...a.slice(3)]).toEqual(['DV-AAAA', 'Guatapé', 'Servicio', '$ 100.000', '$ 12.000', '$ 88.000']);
    expect([b[0], b[1], ...b.slice(3)]).toEqual(['DV-BBBB', 'Jardín', 'Ajuste por reembolso', '-$ 24.000', '-$ 2.880', '-$ 21.120']);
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
    await screen.findByText('DV-CCCC');
    const [retention, balance] = screen.getAllByRole('row').slice(1).map(cells);
    expect([retention[0], retention[1], ...retention.slice(3)]).toEqual(['DV-CCCC', 'Jardín', 'Retención por cancelación', '$ 50.000', '$ 6.000', '$ 44.000']);
    expect([balance[0], balance[1], ...balance.slice(3)]).toEqual(['—', '—', 'Saldo de liquidación anterior', '-$ 8.800', '$ 0', '-$ 8.800']);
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
    expect([...container.querySelectorAll('th')].map((th) => text(th))).toEqual([
      'Reserva', 'Plan', 'Fecha', 'Concepto', 'Bruto', 'Comisión', 'Neto',
    ]);
    const rowCells = [...screen.getAllByRole('row')[1].querySelectorAll('td')];
    expect(rowCells.map((td) => td.getAttribute('data-th'))).toEqual([
      'Reserva', 'Plan', 'Fecha', 'Concepto', 'Bruto', 'Comisión', 'Neto',
    ]);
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
    expect(a.innerHTML).not.toContain('text-heliconia');
    expect(b.innerHTML).toContain('text-heliconia');
  });

  it('sin reservas lo dice con palabras corrientes', async () => {
    detailMock.mockResolvedValue({ ...weekly, liquidacion_items: [] });
    render(<SettlementDetailPage id="liq-s" />);
    expect(await screen.findByText('Sin reservas')).toBeTruthy();
  });
});

describe('Liquidaciones · «Actualizar datos»', () => {
  it('trae las liquidaciones nuevas sin marcadores de carga', async () => {
    setup();
    render(<SettlementsPage />);
    await screen.findByText('2 feb – 8 feb 2026');
    mySettlementsMock.mockResolvedValue([weekly, advance, settlement({ id: 'liq-n', periodo_inicio: '2026-02-09', periodo_fin: '2026-02-15' })]);

    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(screen.getByText('9 feb – 15 feb 2026')).toBeTruthy();
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });

  it('si falla lo avisa (la recarga se rechaza) y se siguen viendo las de antes', async () => {
    setup();
    render(<SettlementsPage />);
    await screen.findByText('2 feb – 8 feb 2026');
    mySettlementsMock.mockRejectedValue(new Error('sin red'));

    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 1 });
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
