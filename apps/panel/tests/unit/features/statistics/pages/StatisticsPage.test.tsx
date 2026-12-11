import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { agency, plan, planDate, sale, text } from '@tests/fixtures';

vi.mock('@/features/agencies/api/agencies.api', () => ({ myAgency: vi.fn() }));
vi.mock('@/features/sales/api/sales.api', () => ({ agencySales: vi.fn(), mySales: vi.fn() }));
vi.mock('@/features/plans/api/plans.api', () => ({ myPlans: vi.fn() }));
vi.mock('@/features/statistics/api/statistics.api', () => ({
  cancellationOrigins: vi.fn(),
  bookingRefunds: vi.fn(),
  reviewsSince: vi.fn(),
}));

import { myAgency } from '@/features/agencies/api/agencies.api';
import { agencySales } from '@/features/sales/api/sales.api';
import { myPlans } from '@/features/plans/api/plans.api';
import { bookingRefunds, cancellationOrigins, reviewsSince } from '@/features/statistics/api/statistics.api';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import type { SaleRow } from '@/features/sales/model/sales';
import type { Refund } from '@/features/statistics/model/cancellations';
import StatisticsPage from '@/features/statistics/pages/StatisticsPage';
import { refreshAll } from '@/shared/lib/useLiveRefresh';

const agencyMock = vi.mocked(myAgency);
const salesMock = vi.mocked(agencySales);
const plansMock = vi.mocked(myPlans);
const originsMock = vi.mocked(cancellationOrigins);
const refundsMock = vi.mocked(bookingRefunds);
const reviewsMock = vi.mocked(reviewsSince);

/** Martes 3-nov-2026, 12:00 en Bogotá: «6 meses» es de junio a noviembre y el anterior, de diciembre a mayo. */
const TUESDAY = new Date(Date.UTC(2026, 10, 3, 17, 0, 0));

const rio = {
  ...plan('Río Claro', [
    planDate({ id: 'r1', fecha: '2026-10-10', cupo_total: 20, cupo_disponible: 5 }),
    planDate({ id: 'r0', fecha: '2026-03-10', cupo_total: 20, cupo_disponible: 10 }),
    planDate({ id: 'rc', fecha: '2026-09-13', cupo_total: 20, cupo_disponible: 20, cancelada_at: '2026-09-10T10:00:00Z', motivo_cancelacion: 'Creciente del río' }),
  ]),
  id: 'rio',
};
const guatape = { ...plan('Guatapé', [planDate({ id: 'g1', fecha: '2026-11-20', cupo_total: 10, cupo_disponible: 8 })]), id: 'gua' };

const CURRENT: SaleRow[] = [
  sale({ booking_id: 'a', plan_titulo: 'Río Claro', fecha: '2026-10-10', pax: 3, monto_total: 3_000_000, comision: 360_000, saldo_agencia: 2_640_000, metodo: 'tarjeta', created_at: '2026-10-01T15:00:00Z' }),
  sale({ booking_id: 'b', plan_titulo: 'Guatapé', fecha: '2026-11-20', pax: 2, monto_total: 1_000_000, comision: 120_000, saldo_agencia: 880_000, metodo: 'nequi', created_at: '2026-11-01T15:00:00Z' }),
  sale({ booking_id: 'c', plan_titulo: 'Río Claro', fecha: '2026-09-13', booking_estado: 'cancelada', metodo: 'pse' }),
  sale({ booking_id: 'd', plan_titulo: 'Río Claro', fecha: '2026-10-10', booking_estado: 'cancelada', pago_estado: null, metodo: null }),
];
const PREVIOUS: SaleRow[] = [
  sale({ booking_id: 'z', plan_titulo: 'Río Claro', fecha: '2026-03-10', pax: 2, monto_total: 2_000_000, comision: 240_000, saldo_agencia: 1_760_000, metodo: 'tarjeta' }),
];
const REFUNDS: Refund[] = [
  { id: 'rf-c', bookingId: 'c', amount: 500_000, percent: 100, status: 'aprobado', origin: 'cancelacion', simulated: true, createdAt: '2026-09-10T10:00:00Z' },
];
const review = (id: string, calificacion: number, plan_titulo: string, created_at: string): AgencyReview => ({
  id,
  calificacion,
  comentario: null,
  nombre_corto: 'Ana M.',
  plan_titulo,
  created_at,
});
const REVIEWS = [
  review('r1', 5, 'Río Claro', '2026-10-12T15:00:00Z'),
  review('r2', 4, 'Guatapé', '2026-11-21T15:00:00Z'),
  review('r3', 3, 'Río Claro', '2026-03-12T15:00:00Z'),
];

/** Ventas por rango pedido: las del período (junio–noviembre) y las del anterior. */
function salesFor(byRange: Record<string, SaleRow[]>) {
  salesMock.mockImplementation(async (_id, from, to) => byRange[`${from}..${to}`] ?? []);
}

function load({ withAgency = true } = {}) {
  agencyMock.mockResolvedValue(withAgency ? agency({ id: 'ag-1', nombre: 'EcoAndes Viajes', comision_pct: 12 }) : null);
  salesFor({ '2026-06-01..2026-11-30': CURRENT, '2025-12-01..2026-05-31': PREVIOUS });
  plansMock.mockResolvedValue([rio, guatape]);
  originsMock.mockResolvedValue([
    { bookingId: 'c', origin: 'salida_cancelada' },
    { bookingId: 'd', origin: null },
  ]);
  refundsMock.mockResolvedValue(REFUNDS);
  reviewsMock.mockResolvedValue(REVIEWS);
}

async function renderPage() {
  const r = render(<StatisticsPage />);
  await screen.findByRole('heading', { level: 1, name: 'Estadísticas' });
  await waitFor(() => expect(document.querySelector('[data-figures]')).toBeTruthy());
  return r;
}

const norm = (s: string | null) => (s ?? '').replace(/[\s\xa0]+/g, ' ').trim();
const chip = (name: string) => within(screen.getByRole('radiogroup', { name: 'Período' })).getByRole('radio', { name });

/** Una cifra clave: su valor y todo lo que dice su celda (el cambio, lo de antes y su aclaración), con su línea de tendencia si la tiene. */
function figure(label: string) {
  const dt = [...document.querySelectorAll('[data-figures] dt')].find((x) => text(x) === label);
  expect(dt, `cifra «${label}»`).toBeTruthy();
  const cell = dt!.parentElement!;
  return { value: text(cell.querySelector('dd > span')), text: text(cell), sparkline: cell.querySelector('svg[viewBox="0 0 200 28"]') };
}

const chart = (name: RegExp) => norm(screen.getByRole('img', { name }).getAttribute('aria-label'));
const salesRequests = () => salesMock.mock.calls.map(([id, from, to]) => [id, from, to]);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TUESDAY);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe('Estadísticas · encabezado y período', () => {
  it('título, qué viajes cuenta y con qué los compara; abre en «6 meses»', async () => {
    load();
    const { container } = await renderPage();
    expect(text(container.querySelector('header p'))).toBe(
      'EcoAndes Viajes: viajes de junio a noviembre de 2026, comparados con los seis meses anteriores (dic 2025 – may 2026).',
    );
    const options = within(screen.getByRole('radiogroup', { name: 'Período' })).getAllByRole('radio');
    expect(options.map((b) => text(b))).toEqual(['30 días', '3 meses', '6 meses', 'Personalizado']);
    expect(options.map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'false', 'true', 'false']);
    expect(text(container)).not.toMatch(/Datos de ejemplo/);
  });

  it('pide a la vez las ventas del período y del anterior, los planes y las reseñas; después, el origen y los reembolsos de las canceladas', async () => {
    load();
    await renderPage();
    expect(salesRequests()).toEqual([
      ['ag-1', '2026-06-01', '2026-11-30'],
      ['ag-1', '2025-12-01', '2026-05-31'],
    ]);
    expect(plansMock).toHaveBeenCalledWith('ag-1');
    expect(reviewsMock).toHaveBeenCalledWith('2025-12-01');
    expect(originsMock).toHaveBeenCalledWith(['c', 'd']);
    expect(refundsMock).toHaveBeenCalledWith(['c', 'd']);
  });

  it('sin canceladas no consulta orígenes ni reembolsos', async () => {
    load();
    salesFor({ '2026-06-01..2026-11-30': [CURRENT[0]] });
    await renderPage();
    expect(originsMock).not.toHaveBeenCalled();
    expect(refundsMock).not.toHaveBeenCalled();
  });

  it('mientras carga por primera vez muestra los marcadores', async () => {
    load();
    agencyMock.mockReturnValue(new Promise(() => {}));
    render(<StatisticsPage />);
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeTruthy();
  });
});

describe('Estadísticas · cifras clave', () => {
  it('las cinco cifras con su cambio frente al período anterior (con flecha y texto, no solo color)', async () => {
    load();
    await renderPage();
    expect(figure('Ingresos netos')).toMatchObject({ value: '$3,5 M' });
    expect(figure('Ingresos netos').text).toMatch(/Subió 100 %\s*antes \$1,8 M$/);
    expect(figure('Reservas pagadas').value).toBe('2');
    expect(figure('Reservas pagadas').text).toMatch(/Subió 100 %\s*antes 1$/);
    expect(figure('Viajeros').value).toBe('5');
    expect(figure('Viajeros').text).toMatch(/Subió 150 %\s*antes 2$/);
    expect(figure('Ocupación promedio').value).toBe('57 %');
    expect(figure('Ocupación promedio').text).toMatch(/Subió 7 pts\s*antes 50 % · 17 de 30 cupos$/);
    expect(figure('Calificación promedio').value).toBe('4,5');
    expect(figure('Calificación promedio').text).toMatch(/Subió 1,5\s*antes 3,0 · 2 reseñas$/);
  });

  it('cada cifra con datos de varios tramos dibuja su línea de tendencia', async () => {
    load();
    await renderPage();
    expect(figure('Ingresos netos').sparkline).toBeTruthy();
    expect(figure('Viajeros').sparkline).toBeTruthy();
    // Ocupación y calificación solo ponen punto en los meses con salidas o reseñas (aquí, octubre y noviembre).
    expect(figure('Ocupación promedio').sparkline).toBeTruthy();
    expect(figure('Calificación promedio').sparkline).toBeTruthy();
  });

  it('con un solo mes con reseñas, la calificación no dibuja línea (un punto no hace tendencia)', async () => {
    load();
    reviewsMock.mockResolvedValue([REVIEWS[0], REVIEWS[2]]);
    await renderPage();
    expect(figure('Calificación promedio').sparkline).toBeNull();
    expect(figure('Viajeros').sparkline).toBeTruthy();
  });

  it('sin nada en el período anterior, el cambio es «—» y se dice «Sin comparación»', async () => {
    load();
    salesFor({ '2026-06-01..2026-11-30': CURRENT });
    await renderPage();
    expect(figure('Ingresos netos').text).toMatch(/Sin comparación · antes \$0$/);
    expect(figure('Reservas pagadas').text).toMatch(/Sin comparación · antes 0$/);
  });
});

describe('Estadísticas · gráficos', () => {
  it('ingresos netos por mes: barras con su valor, la línea del promedio anterior y las reservas y viajeros de cada mes', async () => {
    load();
    await renderPage();
    expect(screen.getByRole('heading', { level: 2, name: 'Ingresos netos por mes' })).toBeTruthy();
    expect(chart(/^Gráfico de barras\. Ingresos netos por mes/)).toBe(
      'Gráfico de barras. Ingresos netos por mes de viaje: junio, 0 pesos; julio, 0 pesos; agosto, 0 pesos; septiembre, 0 pesos; ' +
        'octubre, 2,6 millones de pesos; noviembre, 880 mil pesos. En total, 3,5 millones de pesos. ' +
        'El mes en curso (noviembre) lleva 880 mil pesos. ' +
        'Promedio mensual del período anterior: 293 mil pesos. Reservas por mes: 0, 0, 0, 0, 1 y 1. Viajeros por mes: 0, 0, 0, 0, 3 y 2.',
    );
    const svg = screen.getByRole('img', { name: /^Gráfico de barras/ });
    expect([...svg.querySelectorAll('[data-bar-label]')].map((t) => norm(t.textContent))).toEqual(['Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov']);
    expect(norm(svg.querySelector('[data-bar-value="4"]')!.textContent)).toBe('$2,6 M');
    // Hoy es 3 de noviembre: noviembre sigue en curso, con su valor en la etiqueta y su barra resaltada.
    expect(norm(svg.querySelector('[data-bar-value="5"]')!.textContent)).toBe('$880 mil');
    expect(norm(svg.textContent)).toContain('Noviembre · en curso');
    expect(svg.querySelectorAll('.fill-bar-hi')).toHaveLength(1);
    expect(screen.getByText('Mes en curso')).toBeTruthy();
    expect(svg.querySelector('[data-reference]')).toBeTruthy();
    expect(norm(screen.getByText(/^Promedio mensual del período anterior/).textContent)).toBe('Promedio mensual del período anterior: $293 mil');
  });

  it('ocupación por plan, con la media de la agencia', async () => {
    load();
    await renderPage();
    const section = screen.getByRole('region', { name: 'Ocupación por plan' });
    const meters = within(section).getAllByRole('meter');
    expect(meters.map((m) => norm(m.getAttribute('aria-label')))).toEqual(['Río Claro: 75 %, 15 de 20 cupos', 'Guatapé: 20 %, 2 de 10 cupos']);
    expect(meters.map((m) => [m.getAttribute('aria-valuenow'), m.getAttribute('aria-valuemax')])).toEqual([['15', '20'], ['2', '10']]);
    expect(text(section)).toContain('Río Claro 75 % · 15/20 cupos');
    expect(text(section)).toContain('Promedio de la agencia: 57 %');
    expect(screen.getByRole('link', { name: 'Ver salidas por plan' }).getAttribute('href')).toBe('#/planes');
  });

  it('métodos de pago de las reservas pagadas', async () => {
    load();
    await renderPage();
    expect(chart(/^Métodos de pago/)).toBe('Métodos de pago de las 2 reservas pagadas: Tarjeta, 50 % (1 reserva); Nequi, 50 % (1 reserva).');
    const section = screen.getByRole('region', { name: 'Métodos de pago' });
    expect([...section.querySelectorAll('li')].map((li) => norm(li.textContent))).toEqual(['Tarjeta 50 % · 1', 'Nequi 50 % · 1']);
    expect(norm(screen.getByRole('img', { name: /^Métodos de pago/ }).textContent)).toBe('2 reservas');
    expect(norm(screen.getByText(/billeteras del celular/).textContent)).toBe('Nequi y Daviplata, las billeteras del celular, suman el 50 % de las reservas.');
  });

  it('cancelaciones por origen, con la tasa, los reembolsos y las que nunca se pagaron aparte', async () => {
    load();
    await renderPage();
    const section = screen.getByRole('region', { name: 'Cancelaciones' });
    expect(text(section)).toContain('1 de 3 reservas pagadas');
    expect(text(within(section).getByTestId('cancellation-rate'))).toBe('33 % Subió +33 pts antes 0 %');
    expect(text(within(section).getByRole('region', { name: 'Cancelaciones por plan' }))).toBe('Por plan Río Claro 1');
    expect(text(within(section).getByRole('region', { name: 'Cancelaciones por origen' }))).toBe(
      'Por origen Por el viajero 0 % · 0 reservas Por salida cancelada 33 % · 1 reserva',
    );
    expect(text(section)).toContain('Salida cancelada: Río Claro, dom 13 sep.');
    expect(text(section)).toContain('Reembolsos: $500 mil · 1 aprobado.');
    expect(text(section)).toContain('Aparte, 1 reserva venció o se canceló sin pagarse y no cuenta aquí.');
  });

  it('calificaciones de 1 a 5 con el promedio, contra las reseñas del período anterior', async () => {
    load();
    await renderPage();
    const section = screen.getByRole('region', { name: 'Calificaciones' });
    expect(text(section)).toContain('2 reseñas de viajeros');
    expect(text(within(section).getByTestId('rating-average'))).toBe('4,5 de 5 Subió +1,5 antes 3,0');
    const meters = within(within(section).getByRole('list', { name: 'Reseñas por calificación' })).getAllByRole('meter');
    expect(meters.map((m) => m.getAttribute('aria-label'))).toEqual([
      '5 estrellas: 1 reseña',
      '4 estrellas: 1 reseña',
      '3 estrellas: 0 reseñas',
      '2 estrellas: 0 reseñas',
      '1 estrella: 0 reseñas',
    ]);
    expect(within(section).getByRole('img', { name: '4,5 de 5 estrellas' })).toBeTruthy();
    expect(text(section)).toContain('Mejor calificado: Río Claro (5,0).');
  });

  it('un panel sin datos lo dice en vez de dibujar un gráfico vacío', async () => {
    load();
    plansMock.mockResolvedValue([]);
    reviewsMock.mockResolvedValue([]);
    await renderPage();
    expect(within(screen.getByRole('region', { name: 'Ocupación por plan' })).getByText('No hay salidas en este período.')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Calificaciones' })).getByText('No hay reseñas de este período.')).toBeTruthy();
    expect(screen.queryByRole('img', { name: /^Ocupación por plan/ })).toBeNull();
  });
});

describe('Estadísticas · cambiar el período', () => {
  it('«3 meses» pide septiembre a noviembre y lo compara con junio a agosto', async () => {
    load();
    await renderPage();
    salesMock.mockClear();
    await act(async () => {
      fireEvent.click(chip('3 meses'));
    });
    await waitFor(() => expect(chip('3 meses').getAttribute('aria-checked')).toBe('true'));
    expect(salesRequests()).toEqual([
      ['ag-1', '2026-09-01', '2026-11-30'],
      ['ag-1', '2026-06-01', '2026-08-31'],
    ]);
    await waitFor(() => expect(text(document.querySelector('header p'))).toMatch(/de septiembre a noviembre de 2026/));
  });

  it('«30 días» va por semana', async () => {
    load();
    await renderPage();
    await act(async () => {
      fireEvent.click(chip('30 días'));
    });
    await screen.findByRole('heading', { level: 2, name: 'Ingresos netos por semana' });
    expect(salesRequests().slice(-2)).toEqual([
      ['ag-1', '2026-10-05', '2026-11-03'],
      ['ag-1', '2026-09-05', '2026-10-04'],
    ]);
  });

  it('mientras llegan las cifras del nuevo período se siguen viendo las de antes (sin marcadores)', async () => {
    load();
    await renderPage();
    const pending: ((rows: SaleRow[]) => void)[] = [];
    salesMock.mockImplementation(() => new Promise((resolve) => pending.push(resolve)));
    await act(async () => {
      fireEvent.click(chip('3 meses'));
    });
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
    expect(figure('Ingresos netos').value).toBe('$3,5 M');
    expect(document.querySelector('[data-statistics]')!.getAttribute('aria-busy')).toBe('true');
    expect(text(screen.getByText(/^Actualizando/))).toBe('Actualizando las estadísticas…');
    expect(pending).toHaveLength(2);
    await act(async () => pending.forEach((deliver) => deliver([])));
    await waitFor(() => expect(document.querySelector('[data-statistics]')!.getAttribute('aria-busy')).toBe('false'));
  });

  it('si falla, lo dice con «Reintentar» y se siguen viendo las cifras de antes', async () => {
    load();
    await renderPage();
    salesMock.mockRejectedValue(new Error('Failed to fetch'));
    await act(async () => {
      fireEvent.click(chip('3 meses'));
    });
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toMatch(/^No pudimos cargar las estadísticas de ese período/);
    expect(figure('Ingresos netos').value).toBe('$3,5 M');
    salesFor({ '2026-09-01..2026-11-30': [CURRENT[1]] });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    });
    await waitFor(() => expect(figure('Ingresos netos').value).toBe('$880 mil'));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Estadísticas · rango personalizado', () => {
  async function openCustom() {
    load();
    await renderPage();
    await act(async () => {
      fireEvent.click(chip('Personalizado'));
    });
    return { from: screen.getByLabelText('Desde') as HTMLInputElement, to: screen.getByLabelText('Hasta') as HTMLInputElement };
  }

  it('abre los campos «Desde» y «Hasta» con el período que se ve, y el foco va a «Desde»', async () => {
    const { from, to } = await openCustom();
    expect(chip('Personalizado').getAttribute('aria-checked')).toBe('true');
    expect([from.value, to.value]).toEqual(['2026-06-01', '2026-11-30']);
    await waitFor(() => expect(document.activeElement).toBe(from));
  });

  it('con un rango válido pide esos viajes y los compara con los mismos días anteriores', async () => {
    const { from, to } = await openCustom();
    salesMock.mockClear();
    fireEvent.change(from, { target: { value: '2026-11-10' } });
    fireEvent.change(to, { target: { value: '2026-11-12' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ver estadísticas' }));
    });
    expect(salesRequests()).toEqual([
      ['ag-1', '2026-11-10', '2026-11-12'],
      ['ag-1', '2026-11-07', '2026-11-09'],
    ]);
    await waitFor(() =>
      expect(text(document.querySelector('header p'))).toBe(
        'EcoAndes Viajes: viajes del 10 al 12 de noviembre de 2026, comparados con los 3 días anteriores (7–9 nov 2026).',
      ),
    );
  });

  it('«Hasta» antes de «Desde»: lo dice junto al campo y no consulta', async () => {
    const { from, to } = await openCustom();
    salesMock.mockClear();
    fireEvent.change(from, { target: { value: '2026-11-12' } });
    fireEvent.change(to, { target: { value: '2026-11-10' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ver estadísticas' }));
    });
    expect(to.getAttribute('aria-invalid')).toBe('true');
    expect(text(document.getElementById(to.getAttribute('aria-describedby')!))).toBe('La fecha «Hasta» no puede ser anterior a «Desde».');
    expect(salesMock).not.toHaveBeenCalled();
  });

  it('sin «Desde»: lo pide en ese campo', async () => {
    const { from } = await openCustom();
    fireEvent.change(from, { target: { value: '' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ver estadísticas' }));
    });
    expect(from.getAttribute('aria-invalid')).toBe('true');
    expect(text(document.getElementById(from.getAttribute('aria-describedby')!))).toBe('Elige la fecha «Desde».');
  });

  it('elegir un atajo cierra los campos', async () => {
    await openCustom();
    await act(async () => {
      fireEvent.click(chip('6 meses'));
    });
    expect(screen.queryByLabelText('Desde')).toBeNull();
    expect(chip('6 meses').getAttribute('aria-checked')).toBe('true');
  });
});

describe('Estadísticas · estados', () => {
  it('sin ventas, salidas ni reseñas en los dos períodos: lo dice', async () => {
    load();
    salesFor({});
    plansMock.mockResolvedValue([]);
    reviewsMock.mockResolvedValue([]);
    render(<StatisticsPage />);
    expect(await screen.findByText('Todavía no hay estadísticas')).toBeTruthy();
    expect(screen.getByRole('radiogroup', { name: 'Período' })).toBeTruthy();
    expect(document.querySelector('[data-figures]')).toBeNull();
  });

  it('sin agencia: pide registrarla', async () => {
    load({ withAgency: false });
    render(<StatisticsPage />);
    expect(await screen.findByText('Aún no tienes agencia')).toBeTruthy();
    expect(salesMock).not.toHaveBeenCalled();
  });

  it('si la primera carga falla: «Sin conexión» con «Reintentar», que vuelve a pedir todo', async () => {
    load();
    agencyMock.mockRejectedValueOnce(new Error('Failed to fetch'));
    render(<StatisticsPage />);
    expect(await screen.findByText('Sin conexión')).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    });
    await waitFor(() => expect(document.querySelector('[data-figures]')).toBeTruthy());
    expect(screen.queryByText('Sin conexión')).toBeNull();
  });
});

describe('Estadísticas · actualizar en silencio', () => {
  it('«Actualizar datos» vuelve a pedir el período que se ve, sin marcadores', async () => {
    load();
    await renderPage();
    salesMock.mockClear();
    salesFor({ '2026-06-01..2026-11-30': [CURRENT[1]], '2025-12-01..2026-05-31': PREVIOUS });
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(salesRequests()).toEqual([
      ['ag-1', '2026-06-01', '2026-11-30'],
      ['ag-1', '2025-12-01', '2026-05-31'],
    ]);
    expect(figure('Ingresos netos').value).toBe('$880 mil');
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });

  it('al volver a la ventana también, con el período elegido', async () => {
    load();
    await renderPage();
    await act(async () => {
      fireEvent.click(chip('3 meses'));
    });
    await waitFor(() => expect(text(document.querySelector('header p'))).toMatch(/de septiembre a noviembre/));
    salesMock.mockClear();
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(salesRequests()[0]).toEqual(['ag-1', '2026-09-01', '2026-11-30']);
  });

  it('si falla, la recarga se rechaza y se siguen viendo las cifras de antes', async () => {
    load();
    await renderPage();
    salesMock.mockRejectedValue(new Error('sin red'));
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 1 });
    });
    expect(figure('Ingresos netos').value).toBe('$3,5 M');
    expect(screen.queryByText('Sin conexión')).toBeNull();
  });

  it('una respuesta vieja no pisa un período elegido después', async () => {
    load();
    await renderPage();
    let late!: (rows: SaleRow[]) => void;
    salesMock.mockImplementationOnce(() => new Promise((resolve) => (late = resolve)));
    let refresh!: Promise<unknown>;
    await act(async () => {
      refresh = refreshAll();
    });
    load();
    salesFor({ '2026-09-01..2026-11-30': [CURRENT[1]] });
    await act(async () => {
      fireEvent.click(chip('3 meses'));
    });
    await waitFor(() => expect(figure('Ingresos netos').value).toBe('$880 mil'));
    await act(async () => {
      late(CURRENT);
      await refresh;
    });
    expect(figure('Ingresos netos').value).toBe('$880 mil');
  });
});
