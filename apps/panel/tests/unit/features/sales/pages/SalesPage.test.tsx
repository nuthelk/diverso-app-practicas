import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { agency, text, sale } from '@tests/fixtures';
import type { SaleRow } from '@/features/sales/model/sales';

vi.mock('@/features/sales/api/sales.api', () => ({
  mySales: vi.fn(),
}));

import { mySales } from '@/features/sales/api/sales.api';
import SalesPage from '@/features/sales/pages/SalesPage';
import { refreshAll } from '@/shared/lib/useLiveRefresh';

const mySalesMock = vi.mocked(mySales);

afterEach(() => {
  cleanup(); // sin globals de Vitest, Testing Library no desmonta sola entre tests
  vi.resetAllMocks();
});

const sales = [
  sale({ booking_id: 'a', monto_total: 200000, comision: 24000, saldo_agencia: 176000 }),
  sale({
    booking_id: 'b',
    booking_estado: 'completada',
    monto_total: 100000,
    comision: 12000,
    saldo_agencia: 88000,
  }),
  sale({
    booking_id: 'c',
    booking_estado: 'pendiente_pago',
    pago_estado: null,
    monto_total: 50000,
    comision: 6000,
    saldo_agencia: 44000,
  }),
  sale({
    booking_id: 'd',
    booking_estado: 'cancelada',
    monto_total: 70000,
    comision: 8400,
    saldo_agencia: 61600,
  }),
];

/** Códigos de las filas visibles en la tabla (primera columna). */
function codes(): string[] {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => text(row.querySelector('td')));
}

/** El plan es un desplegable (su nombre es la etiqueta más la opción elegida); el estado, una fila de opciones con su conteo. */
const planButton = () => screen.getByRole('button', { name: /^Plan / });
const statusGroup = () => screen.getByRole('group', { name: 'Estado de la reserva' });
const statusChips = () => within(statusGroup()).getAllByRole('button').map((b) => text(b));
const chosenStatus = () => text(within(statusGroup()).getByRole('button', { pressed: true }));
const chooseStatus = (name: string) => fireEvent.click(within(statusGroup()).getByRole('button', { name }));

/** Abre un desplegable y devuelve sus opciones (la lista queda abierta). */
function openOptions(button: HTMLElement, list: string): string[] {
  fireEvent.click(button);
  return within(screen.getByRole('listbox', { name: list }))
    .getAllByRole('option')
    .map((o) => text(o));
}

function choose(button: HTMLElement, option: string) {
  fireEvent.click(button);
  fireEvent.click(screen.getByRole('option', { name: option }));
}

describe('Ventas', () => {
  it('resume solo las reservas pagadas y lista todas por defecto', async () => {
    mySalesMock.mockResolvedValue({ agency: agency({ comision_pct: 15 }), plans: [], sales });
    const { container } = render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    const t = text(container);

    expect(t).toContain('Ventas pagadas $ 300.000 Todas las fechas · 2 reservas');
    expect(t).toContain('Comisión (15 %) $ 36.000 15 % de las ventas pagadas');
    expect(t).toContain('Saldo a recibir $ 264.000 Ventas menos comisión');
    expect(codes()).toEqual(['DV-a', 'DV-b', 'DV-c', 'DV-d']);
  });

  it('el estado de cada reserva dice Pagada, Pendiente de pago o Cancelada, y la comisión y el saldo solo existen donde hubo cobro', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    const rows = screen.getAllByRole('row').slice(1);
    const states = rows.map((row) => text([...row.querySelectorAll('td')].at(-1)!));
    expect(states).toEqual(['Pagada', 'Pagada', 'Pendiente de pago', 'Cancelada']);

    const money = (row: Element) => [...row.querySelectorAll('td')].slice(5, 7).map((td) => text(td));
    expect(money(rows[0])).toEqual(['$ 24.000', '$ 176.000']);
    for (const row of rows.slice(2)) expect(money(row)).toEqual(['— Sin cobro', '— Sin cobro']);
  });

  it('las cifras van en una franja y la tabla trae cabeceras en español corriente, no en mayúsculas ni siglas', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    const { container } = render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    expect(container.querySelector('dl.strip')).toBeTruthy();
    expect(screen.getAllByRole('columnheader').map((h) => text(h))).toEqual([
      'Código', 'Plan', 'Fecha', 'Viajeros', 'Monto', 'Comisión', 'Saldo', 'Estado',
    ]);
  });

  it('cada celda lleva su título y el código es la principal: en celular la fila pasa a tarjeta sin perder datos', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    const cells = [...screen.getAllByRole('row')[1].querySelectorAll('td')];
    expect(cells.map((td) => td.getAttribute('data-th'))).toEqual([
      'Código', 'Plan', 'Fecha', 'Viajeros', 'Monto', 'Comisión', 'Saldo', 'Estado',
    ]);
    expect(cells.map((td) => td.hasAttribute('data-primary'))).toEqual([true, false, false, false, false, false, false, false]);
    expect(screen.queryByRole('list', { name: 'Ventas' })).toBeNull();
  });

  it('el estado se elige entre «Todas», «Pagadas», «Pendientes» y «Canceladas», cada una con cuántas ventas tiene', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    expect(statusChips()).toEqual(['Todas 4', 'Pagadas 2', 'Pendientes 1', 'Canceladas 1']);
    expect(chosenStatus()).toBe('Todas 4');

    chooseStatus('Pagadas 2');
    expect(chosenStatus()).toBe('Pagadas 2');
  });

  it.each([
    ['Pagadas 2', ['DV-a', 'DV-b']],
    ['Canceladas 1', ['DV-d']],
    ['Pendientes 1', ['DV-c']],
  ])('el estado «%s» deja solo las reservas en ese estado', async (option, expected) => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    chooseStatus(option);
    expect(codes()).toEqual(expected);
  });

  it('las cifras de arriba no dependen del filtro: siempre cuentan las pagadas (confirmadas y completadas)', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    const { container } = render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    expect(text(container)).toContain('Las cifras de arriba cuentan solo las ventas pagadas (confirmadas y completadas).');
    chooseStatus('Canceladas 1');
    expect(text(container)).toContain('Ventas pagadas $ 300.000');
  });

  it('un filtro sin resultados no finge que no hay ventas: lo dice y deja volver a ver todas', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: [sales[0]] });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    chooseStatus('Pendientes 0');
    expect(screen.getByText('Ninguna venta pendiente de pago')).toBeTruthy();
    expect(screen.queryByText('Sin ventas aquí')).toBeNull();
    expect(chosenStatus()).toBe('Pendientes 0');

    chooseStatus('Canceladas 0');
    expect(screen.getByText('Ninguna venta cancelada')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ver todas' }));
    expect(codes()).toEqual(['DV-a']);
  });

  describe('filtro por plan', () => {
    const byPlan = [
      sale({ booking_id: 'a', plan_titulo: 'Street food tour', monto_total: 200000, comision: 24000, saldo_agencia: 176000 }),
      sale({
        booking_id: 'b',
        plan_titulo: 'Graffiti tour',
        booking_estado: 'completada',
        monto_total: 100000,
        comision: 12000,
        saldo_agencia: 88000,
      }),
      sale({
        booking_id: 'c',
        plan_titulo: 'Street food tour',
        booking_estado: 'cancelada',
        monto_total: 70000,
        comision: 8400,
        saldo_agencia: 61600,
      }),
      sale({
        booking_id: 'd',
        plan_titulo: 'Street food tour',
        booking_estado: 'completada',
        monto_total: 50000,
        comision: 6000,
        saldo_agencia: 44000,
      }),
    ];

    it('el plan se elige en un desplegable: «Todos los planes» y cada plan con ventas, en orden alfabético', async () => {
      mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: byPlan });
      render(<SalesPage />);
      await screen.findByRole('heading', { name: 'Ventas' });
      expect(text(planButton())).toBe('Todos los planes');
      expect(openOptions(planButton(), 'Plan')).toEqual(['Todos los planes', 'Graffiti tour', 'Street food tour']);
    });

    it('elegir un plan acota la tabla, las cifras de arriba y los conteos de cada estado', async () => {
      mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: byPlan });
      const { container } = render(<SalesPage />);
      await screen.findByRole('heading', { name: 'Ventas' });
      expect(text(container)).toContain('Ventas pagadas $ 350.000');

      choose(planButton(), 'Street food tour');
      expect(text(planButton())).toBe('Street food tour');
      expect(codes()).toEqual(['DV-a', 'DV-c', 'DV-d']);
      expect(text(container)).toContain('Ventas pagadas $ 250.000');
      expect(text(container)).toContain('Comisión (12 %) $ 30.000');
      expect(text(container)).toContain('Saldo a recibir $ 220.000');
      expect(statusChips()).toEqual(['Todas 3', 'Pagadas 2', 'Pendientes 0', 'Canceladas 1']);
    });

    it('plan y estado se combinan, y «Ver todas» quita los dos', async () => {
      mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: byPlan });
      render(<SalesPage />);
      await screen.findByRole('heading', { name: 'Ventas' });
      choose(planButton(), 'Street food tour');
      chooseStatus('Pagadas 2');
      expect(codes()).toEqual(['DV-a', 'DV-d']);

      // Al cambiar de plan, el estado elegido se mantiene.
      choose(planButton(), 'Graffiti tour');
      expect(codes()).toEqual(['DV-b']);
      chooseStatus('Canceladas 0');
      expect(screen.getByText('Ninguna venta cancelada')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Ver todas' }));
      expect(codes()).toEqual(['DV-a', 'DV-b', 'DV-c', 'DV-d']);
      expect(text(planButton())).toBe('Todos los planes');
      expect(chosenStatus()).toBe('Todas 4');
    });
  });

  it('sin agencia usa la comisión por defecto del 12 %', async () => {
    mySalesMock.mockResolvedValue({ agency: null, plans: [], sales: [] });
    const { container } = render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    expect(text(container)).toContain('Comisión (12 %) $ 0');
    expect(screen.getByText('Sin ventas aquí')).toBeTruthy();
  });

  it('no repite el aviso de «Modo de prueba» del marco y enlaza la conciliación con Liquidaciones', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    const { container } = render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    const t = text(container);
    expect(t).not.toContain('Modo de prueba');
    expect(t).not.toContain('Wompi');
    expect(t).not.toContain('no se mueve dinero real');
    expect(screen.getByRole('link', { name: 'Liquidaciones' }).getAttribute('href')).toBe('#/liquidaciones');
  });

  it('si falla la carga muestra el error', async () => {
    mySalesMock.mockRejectedValue(new Error('sin red'));
    render(<SalesPage />);
    expect(await screen.findByText('Sin conexión')).toBeTruthy();
  });
});

describe('Ventas · paginador', () => {
  const many = Array.from({ length: 30 }, (_, i) => sale({ booking_id: String(i + 1).padStart(2, '0') }));
  const pageCodes = () => codes().map((c) => c.replace('DV-', ''));

  it('con más de 12 reservas muestra 12 por página, dice el tramo y pasa de página con «anterior» y «siguiente»', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: many });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    const pager = screen.getByRole('navigation', { name: 'Páginas' });
    expect(pageCodes()).toHaveLength(12);
    expect(text(pager)).toContain('1–12 de 30');
    expect((screen.getByRole('button', { name: 'Página anterior' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(pageCodes()[0]).toBe('13');
    expect(text(pager)).toContain('13–24 de 30');

    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(pageCodes()).toHaveLength(6);
    expect(text(pager)).toContain('25–30 de 30');
    expect((screen.getByRole('button', { name: 'Página siguiente' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(text(pager)).toContain('13–24 de 30');
  });

  it('al cambiar un filtro vuelve a la primera página; con una sola página no hay paginador', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: many });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    chooseStatus('Pagadas 30');
    expect(text(screen.getByRole('navigation', { name: 'Páginas' }))).toContain('1–12 de 30');

    chooseStatus('Canceladas 0');
    expect(screen.queryByRole('navigation', { name: 'Páginas' })).toBeNull();
  });
});

describe('Ventas · al volver a la ventana', () => {
  it('trae las ventas nuevas sin volver a los marcadores de carga', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: sales.slice(0, 1) });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    expect(codes()).toEqual(['DV-a']);

    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: sales.slice(0, 2) });
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    await vi.waitFor(() => expect(codes()).toEqual(['DV-a', 'DV-b']));
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });
});

/** Responde según el rango pedido: sin fechas, todas; con fechas, las de `ranged`. */
function respond(ranged: SaleRow[], all: SaleRow[] = sales) {
  mySalesMock.mockImplementation(async (options = {}) => ({
    agency: agency(),
    plans: [],
    sales: options.from || options.to ? ranged : all,
  }));
}

const fromInput = () => screen.getByLabelText('Desde') as HTMLInputElement;
const toInput = () => screen.getByLabelText('Hasta') as HTMLInputElement;
const clearButton = () => screen.queryByRole('button', { name: 'Limpiar fechas' });
const lastRequest = () => mySalesMock.mock.calls.at(-1)?.[0];

/** Escribe las fechas y espera a que lleguen sus ventas (mientras tanto la página dice «Buscando…»). */
async function setDates(from: string | null, to: string | null) {
  await act(async () => {
    if (from !== null) fireEvent.change(fromInput(), { target: { value: from } });
    if (to !== null) fireEvent.change(toInput(), { target: { value: to } });
  });
  await vi.waitFor(() => expect(screen.queryByText(/Buscando las ventas de esas fechas/)).toBeNull());
}

describe('Ventas · fechas del viaje', () => {
  it('ofrece «Desde» y «Hasta» como fechas con su etiqueta; sin fechas pide las ventas como siempre', async () => {
    respond([]);
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    expect(screen.getByRole('group', { name: 'Fecha del viaje' })).toBeTruthy();
    expect(fromInput().type).toBe('date');
    expect(toInput().type).toBe('date');
    expect(fromInput().value).toBe('');
    expect(clearButton()).toBeNull();
    expect(mySalesMock).toHaveBeenCalledTimes(1);
    expect(lastRequest()).toEqual({});
  });

  it('con fechas las pide al servidor por fecha del viaje (sin el tope de las últimas 200) y no vuelve a los marcadores', async () => {
    respond([sales[1]]);
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });

    await setDates('2026-11-01', null);
    expect(lastRequest()).toStrictEqual({ from: '2026-11-01' });
    await setDates(null, '2026-11-30');
    expect(lastRequest()).toStrictEqual({ from: '2026-11-01', to: '2026-11-30' });

    await vi.waitFor(() => expect(codes()).toEqual(['DV-b']));
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
    expect(fromInput().value).toBe('2026-11-01');
  });

  it('las cifras y los conteos de los filtros cuentan solo las ventas de esas fechas', async () => {
    respond([sales[1], sales[2]]);
    const { container } = render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    expect(text(container)).toContain('Ventas pagadas $ 300.000');

    await setDates('2026-11-01', '2026-11-30');
    await vi.waitFor(() => expect(text(container)).toContain('Ventas pagadas $ 100.000'));
    expect(text(container)).toContain('Comisión (12 %) $ 12.000');
    expect(text(container)).toContain('Saldo a recibir $ 88.000');
    expect(text(container)).toContain('Del 1 al 30 nov de 2026 · 1 reserva');
    expect(statusChips()).toEqual(['Todas 2', 'Pagadas 1', 'Pendientes 1', 'Canceladas 0']);
  });

  it('«Hasta» antes de «Desde» se avisa junto al campo y no se consulta ese rango', async () => {
    respond([sales[1]]);
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });

    await setDates('2026-11-30', '2026-11-01');
    expect(screen.getByRole('alert').textContent).toContain('La fecha «Hasta» no puede ser anterior a «Desde».');
    expect(toInput().getAttribute('aria-invalid')).toBe('true');
    expect(mySalesMock.mock.calls.map(([o]) => o)).not.toContainEqual({ from: '2026-11-30', to: '2026-11-01' });

    await setDates(null, '2026-12-15');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(lastRequest()).toStrictEqual({ from: '2026-11-30', to: '2026-12-15' });
  });

  it('«Limpiar fechas» aparece con un rango, lo quita, vuelve a pedir sin fechas y deja el foco en «Desde»', async () => {
    respond([sales[1]]);
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    await setDates(null, '2026-11-30');
    expect(clearButton()).toBeTruthy();

    await act(async () => {
      fireEvent.click(clearButton()!);
    });
    expect(fromInput().value).toBe('');
    expect(toInput().value).toBe('');
    expect(clearButton()).toBeNull();
    expect(document.activeElement).toBe(fromInput());
    expect(lastRequest()).toEqual({});
    await vi.waitFor(() => expect(codes()).toEqual(['DV-a', 'DV-b', 'DV-c', 'DV-d']));
  });

  it('sin ventas en esas fechas nombra el rango y no sugiere que nunca hubo ventas', async () => {
    respond([]);
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    await setDates('2030-01-01', '2030-01-31');
    expect(await screen.findByText('No hay ventas entre el 1 y el 31 de enero de 2030.')).toBeTruthy();
    expect(screen.getByText('Ninguna reserva tiene viaje en esas fechas.')).toBeTruthy();
    expect(screen.queryByText(/Cuando los viajeros reserven/)).toBeNull();
  });

  describe('sin ventas en esas fechas, con la fecha de hoy fija', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-12-11T15:00:00Z'));
    });
    afterEach(() => vi.useRealTimers());

    it('«Ver los últimos 30 días» ensancha el rango y vuelve a pedir las ventas', async () => {
      respond([]);
      render(<SalesPage />);
      await screen.findByRole('heading', { name: 'Ventas' });
      await setDates('2026-12-01', '2026-12-07');

      respond([sales[1]]);
      await act(async () => {
        fireEvent.click(await screen.findByRole('button', { name: 'Ver los últimos 30 días' }));
      });
      expect(lastRequest()).toStrictEqual({ from: '2026-11-12', to: '2026-12-11' });
      expect(fromInput().value).toBe('2026-11-12');
      expect(toInput().value).toBe('2026-12-11');
      await vi.waitFor(() => expect(codes()).toEqual(['DV-b']));
    });

    it('si ya se ven los últimos 30 días, ofrece «Ver todas las fechas» en su lugar', async () => {
      respond([]);
      render(<SalesPage />);
      await screen.findByRole('heading', { name: 'Ventas' });
      await setDates('2026-11-12', '2026-12-11');
      expect(screen.queryByRole('button', { name: 'Ver los últimos 30 días' })).toBeNull();

      await act(async () => {
        fireEvent.click(await screen.findByRole('button', { name: 'Ver todas las fechas' }));
      });
      expect(lastRequest()).toEqual({});
      expect(fromInput().value).toBe('');
    });
  });

  it('si fallan las ventas de esas fechas lo avisa en la página y «Reintentar» las vuelve a pedir', async () => {
    respond([sales[1]]);
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    mySalesMock.mockRejectedValueOnce(new Error('sin red'));
    await setDates('2026-11-01', null);

    expect(await screen.findByText(/No pudimos traer las ventas de esas fechas/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Ventas' })).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    });
    await vi.waitFor(() => expect(codes()).toEqual(['DV-b']));
    expect(lastRequest()).toStrictEqual({ from: '2026-11-01' });
    expect(screen.queryByText(/No pudimos traer las ventas de esas fechas/)).toBeNull();
  });
});

describe('Ventas · «Actualizar datos»', () => {
  it('vuelve a pedir las ventas con las fechas elegidas, sin marcadores de carga', async () => {
    respond([sales[1]]);
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    await setDates('2026-11-01', '2026-11-30');
    await vi.waitFor(() => expect(codes()).toEqual(['DV-b']));
    const calls = mySalesMock.mock.calls.length;

    respond([sales[1], sales[0]]);
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(mySalesMock).toHaveBeenCalledTimes(calls + 1);
    expect(lastRequest()).toStrictEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(codes()).toEqual(['DV-b', 'DV-a']);
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });

  it('al volver a la ventana también conserva las fechas elegidas', async () => {
    respond([sales[1]]);
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    await setDates('2026-11-01', null);
    await vi.waitFor(() => expect(codes()).toEqual(['DV-b']));
    const calls = mySalesMock.mock.calls.length;

    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(mySalesMock).toHaveBeenCalledTimes(calls + 1);
    expect(lastRequest()).toStrictEqual({ from: '2026-11-01' });
  });

  it('si falla lo avisa (la recarga se rechaza) y se siguen viendo las ventas de antes', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    mySalesMock.mockRejectedValue(new Error('sin red'));

    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 1 });
    });
    expect(codes()).toEqual(['DV-a', 'DV-b', 'DV-c', 'DV-d']);
    expect(screen.queryByText('Sin conexión')).toBeNull();
  });

  it('tras un error de carga, una recarga que funciona muestra las ventas', async () => {
    mySalesMock.mockRejectedValueOnce(new Error('sin red'));
    render(<SalesPage />);
    expect(await screen.findByText('Sin conexión')).toBeTruthy();
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });

    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(screen.queryByText('Sin conexión')).toBeNull();
    expect(codes()).toEqual(['DV-a', 'DV-b', 'DV-c', 'DV-d']);
  });
});
