import { afterEach, describe, expect, it, vi } from 'vitest';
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

/** Los desplegables de la página: su nombre es la etiqueta más la opción elegida. */
const statusButton = () => screen.getByRole('button', { name: /^Estado de la reserva / });
const planButton = () => screen.getByRole('button', { name: /^Plan / });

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

    expect(t).toContain('Ventas pagadas $ 300.000');
    expect(t).toContain('Comisión (15%) - $ 36.000');
    expect(t).toContain('Saldo a recibir $ 264.000');
    expect(codes()).toEqual(['DV-a', 'DV-b', 'DV-c', 'DV-d']);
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

  it('el estado se elige en un desplegable, con cuántas ventas tiene cada uno, y el botón muestra el elegido', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    expect(screen.queryByRole('group', { name: 'Filtrar ventas' })).toBeNull();
    expect(text(statusButton())).toBe('Todas (4)');
    expect(openOptions(statusButton(), 'Estado de la reserva')).toEqual([
      'Todas (4)', 'Confirmadas (1)', 'Completadas (1)', 'Canceladas (1)', 'Pendientes de pago (1)',
    ]);

    fireEvent.click(screen.getByRole('option', { name: 'Completadas (1)' }));
    expect(text(statusButton())).toBe('Completadas (1)');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it.each([
    ['Confirmadas (1)', ['DV-a']],
    ['Completadas (1)', ['DV-b']],
    ['Canceladas (1)', ['DV-d']],
    ['Pendientes de pago (1)', ['DV-c']],
  ])('el estado «%s» deja solo las reservas en ese estado', async (option, expected) => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    choose(statusButton(), option);
    expect(codes()).toEqual(expected);
  });

  it('las cifras de arriba no dependen del filtro: siempre cuentan las pagadas (confirmadas y completadas)', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    const { container } = render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    expect(text(container)).toContain('Las cifras de arriba cuentan solo las ventas pagadas (confirmadas y completadas).');
    choose(statusButton(), 'Canceladas (1)');
    expect(text(container)).toContain('Ventas pagadas $ 300.000');
  });

  it('un filtro sin resultados no finge que no hay ventas: lo dice y deja volver a ver todas', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: [sales[0]] });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    choose(statusButton(), 'Pendientes de pago (0)');
    expect(screen.getByText('Ninguna venta pendiente de pago')).toBeTruthy();
    expect(screen.queryByText('Sin ventas aquí')).toBeNull();
    expect(text(statusButton())).toBe('Pendientes de pago (0)');

    choose(statusButton(), 'Canceladas (0)');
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
      expect(text(container)).toContain('- $ 30.000');
      expect(text(container)).toContain('Saldo a recibir $ 220.000');
      expect(openOptions(statusButton(), 'Estado de la reserva')).toEqual([
        'Todas (3)', 'Confirmadas (1)', 'Completadas (1)', 'Canceladas (1)', 'Pendientes de pago (0)',
      ]);
    });

    it('plan y estado se combinan, y «Ver todas» quita los dos', async () => {
      mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: byPlan });
      render(<SalesPage />);
      await screen.findByRole('heading', { name: 'Ventas' });
      choose(planButton(), 'Street food tour');
      choose(statusButton(), 'Completadas (1)');
      expect(codes()).toEqual(['DV-d']);

      // Al cambiar de plan, el estado elegido se mantiene.
      choose(planButton(), 'Graffiti tour');
      expect(codes()).toEqual(['DV-b']);
      choose(statusButton(), 'Canceladas (0)');
      expect(screen.getByText('Ninguna venta cancelada')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Ver todas' }));
      expect(codes()).toEqual(['DV-a', 'DV-b', 'DV-c', 'DV-d']);
      expect(text(planButton())).toBe('Todos los planes');
      expect(text(statusButton())).toBe('Todas (4)');
    });
  });

  it('sin agencia usa la comisión por defecto del 12 %', async () => {
    mySalesMock.mockResolvedValue({ agency: null, plans: [], sales: [] });
    const { container } = render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    expect(text(container)).toContain('Comisión (12%) - $ 0');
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
    expect(text(container)).toContain('Comisión (12%) - $ 12.000');
    expect(text(container)).toContain('Saldo a recibir $ 88.000');
    expect(openOptions(statusButton(), 'Estado de la reserva')).toEqual([
      'Todas (2)', 'Confirmadas (0)', 'Completadas (1)', 'Canceladas (0)', 'Pendientes de pago (1)',
    ]);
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

  it('sin ventas en esas fechas lo dice sin sugerir que nunca hubo ventas', async () => {
    respond([]);
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    await setDates('2030-01-01', '2030-01-31');
    expect(await screen.findByText('Ninguna reserva tiene viaje en esas fechas.')).toBeTruthy();
    expect(screen.queryByText(/Cuando los viajeros reserven/)).toBeNull();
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
