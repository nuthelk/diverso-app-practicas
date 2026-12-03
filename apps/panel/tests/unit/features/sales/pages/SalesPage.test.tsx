import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { agency, text, sale } from '@tests/fixtures';

vi.mock('@/features/sales/api/sales.api', () => ({
  mySales: vi.fn(),
}));

import { mySales } from '@/features/sales/api/sales.api';
import SalesPage from '@/features/sales/pages/SalesPage';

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

  it('los filtros muestran cuántas ventas tiene cada uno y marcan el elegido con aria-pressed', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    const group = screen.getByRole('group', { name: 'Filtrar ventas' });
    const chips = within(group).getAllByRole('button');
    expect(chips.map((c) => text(c))).toEqual(['Todas 4', 'Pagadas 2', 'Pendientes de pago 1']);
    expect(chips.map((c) => c.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);

    await fireEvent.click(screen.getByRole('button', { name: 'Pagadas 2' }));
    expect(chips.map((c) => c.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
  });

  it('el filtro «Pagadas» deja confirmadas y completadas', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    await fireEvent.click(screen.getByRole('button', { name: 'Pagadas 2' }));
    expect(codes()).toEqual(['DV-a', 'DV-b']);
  });

  it('el filtro «Pendientes de pago» deja solo pendiente_pago', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    await fireEvent.click(screen.getByRole('button', { name: 'Pendientes de pago 1' }));
    expect(codes()).toEqual(['DV-c']);
  });

  it('un filtro sin resultados no finge que no hay ventas: lo dice y deja volver a ver todas', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [], sales: [sales[0]] });
    render(<SalesPage />);
    await screen.findByRole('heading', { name: 'Ventas' });
    await fireEvent.click(screen.getByRole('button', { name: 'Pendientes de pago 0' }));
    expect(screen.getByText('Ninguna venta pendiente de pago')).toBeTruthy();
    expect(screen.queryByText('Sin ventas aquí')).toBeNull();
    expect(screen.getByRole('button', { name: 'Pendientes de pago 0' }).getAttribute('aria-pressed')).toBe('true');

    await fireEvent.click(screen.getByRole('button', { name: 'Ver todas' }));
    expect(codes()).toEqual(['DV-a']);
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
