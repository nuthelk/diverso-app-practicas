import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { agency, payoutAccountSummary, planDate, settlement, plan, text, sale } from '@tests/fixtures';

vi.mock('@/features/sales/api/sales.api', () => ({
  mySales: vi.fn(),
  agencySales: vi.fn(),
}));
vi.mock('@/features/settlements/api/settlements.api', () => ({
  mySettlements: vi.fn(),
  payoutAccountSummaries: vi.fn(),
}));
vi.mock('@/features/overview/api/overview.api', () => ({
  listAttendees: vi.fn(),
  recentReviews: vi.fn(),
}));

import { payoutAccountSummaries, mySettlements } from '@/features/settlements/api/settlements.api';
import { mySales, agencySales } from '@/features/sales/api/sales.api';
import { listAttendees, recentReviews } from '@/features/overview/api/overview.api';
import OverviewPage from '@/features/overview/pages/OverviewPage';
import { RNT_RENEWAL_URL } from '@/features/overview/model/overview';
import type { Attendee, RecentReview } from '@/features/overview/model/attendees';
import type { SaleRow } from '@/features/sales/model/sales';
import { cop } from '@/shared/lib/format';
import { refreshAll } from '@/shared/lib/useLiveRefresh';

const mySalesMock = vi.mocked(mySales);
const agencySalesMock = vi.mocked(agencySales);
const settlementsMock = vi.mocked(mySettlements);
const accountsMock = vi.mocked(payoutAccountSummaries);
const attendeesMock = vi.mocked(listAttendees);
const reviewsMock = vi.mocked(recentReviews);

// El tsconfig de React ya trae los tipos de Node (`process.env.TZ`): no hace falta declarar `process` como en Svelte.

type Data = Awaited<ReturnType<typeof mySales>>;

/** Martes 3-nov-2026, 12:00 en Bogotá: el período por defecto es noviembre (1–30) y la semana, del 2 al 8. */
const TUESDAY = new Date(Date.UTC(2026, 10, 3, 17, 0, 0));

/** Río Claro (06:30) y San Rafael (06:00), 24 cupos por salida; una fecha de diciembre solo para el calendario. */
const rio = {
  ...plan('Río Claro 2 días con hospedaje', [
    planDate({ id: 'rc5', fecha: '2026-11-05', cupo_total: 24, cupo_disponible: 19 }),
    planDate({ id: 'rc8', fecha: '2026-11-08', cupo_total: 24, cupo_disponible: 21 }),
    planDate({ id: 'rc11', fecha: '2026-11-11', cupo_total: 24, cupo_disponible: 20 }),
    planDate({ id: 'rc-dic', fecha: '2026-12-08', cupo_total: 24, cupo_disponible: 10 }),
  ]),
  id: 'rc',
  hora_salida: '06:30:00',
};
const san = {
  ...plan('Cascadas de San Rafael', [
    planDate({ id: 'sr8', fecha: '2026-11-08', cupo_total: 24, cupo_disponible: 22 }),
    planDate({ id: 'sr11', fecha: '2026-11-11', cupo_total: 24, cupo_disponible: 19 }),
  ]),
  id: 'sr',
  hora_salida: '06:00:00',
};

const attendeeRow = (plan_date_id: string, booking_id: string, nombre_corto: string, pax: number, estado: Attendee['estado'] = 'confirmada'): Attendee => ({
  plan_date_id,
  booking_id,
  codigo: `DV-${booking_id}`,
  nombre_corto,
  pax,
  estado,
});

const review = (partial: Partial<RecentReview> = {}): RecentReview => ({
  calificacion: 5,
  comentario: 'Plan muy bien armado',
  nombre_corto: 'Juan David Z.',
  plan_titulo: 'Río Claro 2 días con hospedaje',
  created_at: '2026-11-02T20:00:00Z',
  ...partial,
});

/** Una venta de «Río Claro 2 días con hospedaje» (el título que cruza con la salida). */
const rioSale = (partial: Partial<SaleRow> & Pick<SaleRow, 'booking_id'>) => sale({ plan_titulo: 'Río Claro 2 días con hospedaje', fecha: '2026-11-05', ...partial });

/** Agencia al día (RNT vigente, cuenta registrada) salvo lo que se indique. */
function load(
  partial: Partial<Data> = {},
  extras: { settlements?: ReturnType<typeof settlement>[]; accounts?: ReturnType<typeof payoutAccountSummary>[]; reviews?: RecentReview[]; bookings?: Attendee[]; byPeriod?: SaleRow[] } = {},
) {
  mySalesMock.mockResolvedValue({ agency: agency(), plans: [rio, san], sales: [], ...partial });
  agencySalesMock.mockResolvedValue(extras.byPeriod ?? []);
  settlementsMock.mockResolvedValue(extras.settlements ?? [settlement()]);
  accountsMock.mockResolvedValue(extras.accounts ?? [payoutAccountSummary()]);
  reviewsMock.mockResolvedValue(extras.reviews ?? []);
  attendeesMock.mockResolvedValue(extras.bookings ?? []);
}

async function renderPage() {
  const r = render(<OverviewPage />);
  await screen.findByRole('heading', { level: 1 });
  return r;
}

const rows = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('tbody tr[data-departure-id]')];
const ids = (c: HTMLElement) => rows(c).map((f) => f.getAttribute('data-departure-id'));
const rowOf = (c: HTMLElement, id: string) => c.querySelector<HTMLElement>(`tr[data-departure-id="${id}"]`)!;
const planBtn = (c: HTMLElement, id: string) => rowOf(c, id).querySelector<HTMLButtonElement>('[data-plan-btn]')!;
const detail = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-detail]');
const norm = (s: string) => s.replace(/[\s\u00a0]+/g, ' ');
/** Un monto como lo lee `text()` (los espacios de `cop` no son separables). */
const money = (n: number) => norm(cop(n));

/** Una cifra de la franja: su valor y su aclaración. */
function figure(c: HTMLElement, label: string) {
  const dt = [...c.querySelectorAll('[data-figures] dt')].find((x) => text(x) === label);
  expect(dt, `cifra «${label}»`).toBeTruthy();
  const spans = dt!.parentElement!.querySelectorAll('dd > span');
  return { value: text(spans[0]), sub: text(spans[1]) };
}

const trigger = () => screen.getByRole('button', { name: /^Filtrar por fecha/ });
const dialog = () => screen.getByRole('dialog', { name: 'Filtrar por fecha' });
const calendarDay = (iso: string) => document.querySelector<HTMLButtonElement>(`[data-day="${iso}"]`)!;

async function openCalendar() {
  await fireEvent.click(trigger());
  return screen.findByRole('dialog', { name: 'Filtrar por fecha' });
}

/** Abre el calendario y elige un atajo; espera a que se cierre. */
async function choosePreset(name: string) {
  const d = await openCalendar();
  await fireEvent.click(within(d).getByRole('button', { name }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TUESDAY);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('ResumenPage · encabezado', () => {
  it('título «Resumen», la fecha de hoy y «Nuevo plan»; el nombre y el estado de la agencia ya no se repiten aquí', async () => {
    load();
    const { container } = await renderPage();
    const header = container.querySelector('header') as HTMLElement;
    expect(text(header.querySelector('h1'))).toBe('Resumen');
    expect(text(header.querySelector('time'))).toBe('Martes 3 de noviembre de 2026');
    expect(header.querySelector('time')!.getAttribute('datetime')).toBe('2026-11-03');
    expect(text(header)).not.toMatch(/Aventuras Antioquia|RNT|Verificada|Buen día/);
    expect(screen.getByRole('link', { name: 'Nuevo plan' }).getAttribute('href')).toBe('#/planes/nuevo');
  });

  it('«Cambiar logo» ya no está aquí: el logo se cambia en el perfil de la agencia', async () => {
    load({ agency: agency({ id: 'ag-1' }) });
    const { container } = await renderPage();
    expect(screen.queryByRole('button', { name: 'Cambiar logo' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Logo' })).toBeNull();
    expect(screen.queryByLabelText('Archivo del logo')).toBeNull();
    expect(text(container)).not.toMatch(/logo/i);
    // el resto del encabezado sigue igual: la fecha de hoy va sin el enlace que había detrás
    expect(text(container.querySelector('header p'))).toBe('Martes 3 de noviembre de 2026');
  });

  it('pide las ventas de los viajes del mes en curso (Bogotá), de su primer a su último día', async () => {
    load();
    await renderPage();
    expect(mySalesMock).toHaveBeenCalledWith({ from: '2026-11-01', to: '2026-11-30' });
    expect(agencySalesMock).not.toHaveBeenCalled();
  });
});

describe('ResumenPage · estructura', () => {
  it('el orden: por resolver, cifras del período, salidas del período, tus planes y reseñas', async () => {
    load({ agency: agency({ rnt_vigente_hasta: '2026-11-14' }) }, { accounts: [] });
    const { container } = await renderPage();
    const titles = [...container.querySelectorAll('h2')].map((h) => text(h));
    expect(titles).toEqual([
      expect.stringMatching(/^Por resolver/),
      'Cifras del período seleccionado',
      'Salidas del período',
      'Tus planes',
      'Reseñas recientes',
    ]);
  });

  it('ya no hay tarjetas de indicadores, líneas de tendencia, agenda semanal, panel lateral ni «Este mes te corresponde»', async () => {
    load({ sales: [sale({ booking_id: 'a', fecha: '2026-11-05' })] });
    const { container } = await renderPage();
    expect(container.querySelectorAll('[data-kpi], svg[data-spark], [data-month], [data-week], [data-attendees], [data-money]')).toHaveLength(0);
    const t = text(container);
    expect(t).not.toMatch(/Próximas salidas|Personas por viajar|Calificación de tus planes|Salidas de la semana|Este mes te corresponde/);
  });

  it('la pantalla no tiene tope de ancho por debajo de 1920 px', async () => {
    load();
    const { container } = await renderPage();
    expect((container.querySelector('.mx-auto') as HTMLElement).style.maxWidth).toBe('1920px');
  });

  it('en una sola fuente: nada de la serif de títulos, tamaños sueltos ni radios sueltos (con el calendario abierto también)', async () => {
    load({ sales: [sale({ booking_id: 'a', fecha: '2026-11-05' })] });
    const { container } = await renderPage();
    await openCalendar();
    for (const html of [container.innerHTML, document.body.innerHTML]) {
      expect(html).not.toContain('font-titulo');
      expect(html).not.toMatch(/text-\[|rounded-\[/);
    }
    const valueOf = (label: string) => [...container.querySelectorAll('[data-figures] dt')].find((x) => text(x) === label)!.parentElement!.querySelector('dd > span')!;
    expect(valueOf('Salidas').className).toContain('figure');
    expect(valueOf('Te corresponde').className).toContain('figure');
  });
});

describe('ResumenPage · por resolver', () => {
  it('lo urgente primero: renovar el RNT y luego registrar la cuenta, con el número de pendientes', async () => {
    load({ agency: agency({ rnt_vigente_hasta: '2026-11-03' }) }, { accounts: [] });
    await renderPage();
    const region = screen.getByRole('region', { name: /Por resolver/ });
    const items = within(region).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(text(items[0])).toContain('Urgente · hoy');
    expect(text(items[0])).toContain('Tu RNT vence hoy.');
    expect(within(items[0]).getByRole('link', { name: 'Renovar RNT' }).getAttribute('href')).toBe(RNT_RENEWAL_URL);
    expect(text(items[1])).toContain('Pendiente');
    expect(within(items[1]).getByRole('link', { name: 'Registrar cuenta' }).getAttribute('href')).toBe('#/cuenta-dispersiones');
    expect(text(region.querySelector('[data-count]'))).toBe('2');
    expect(text(region.querySelector('h2'))).toBe('Por resolver 2 (2 avisos)');
  });

  it('el aviso de RNT urgente se pinta distinto del pendiente', async () => {
    load({ agency: agency({ rnt_vigente_hasta: '2026-11-03' }) }, { accounts: [] });
    const { container } = await renderPage();
    expect(container.querySelector('[data-notice="rnt"]')!.className).toContain('bg-heliconia-bg');
    expect(container.querySelector('[data-notice="account"]')!.className).not.toContain('bg-heliconia-bg');
  });

  it('sin nada pendiente: una línea tranquila «Todo al día», sin lista ni contador', async () => {
    load();
    const { container } = await renderPage();
    const region = screen.getByRole('region', { name: 'Por resolver' });
    expect(text(region.querySelector('[data-all-clear]'))).toBe('Todo al día');
    expect(within(region).queryAllByRole('listitem')).toHaveLength(0);
    expect(container.querySelector('[data-count]')).toBeNull();
  });

  it('agregar fechas cuando no queda ninguna salida próxima', async () => {
    load({ plans: [plan('Guatapé', [planDate({ id: 'x', fecha: '2025-01-01' })])] });
    await renderPage();
    const region = screen.getByRole('region', { name: /Por resolver/ });
    expect(within(region).getByRole('link', { name: 'Agregar fechas' }).getAttribute('href')).toBe('#/planes');
  });

  it('agencia en verificación: avisa y ofrece crear un plan', async () => {
    load({ agency: agency({ estado_verificacion: 'pendiente', rnt_vigente_hasta: null }) });
    await renderPage();
    const region = screen.getByRole('region', { name: /Por resolver/ });
    expect(text(region)).toContain('Tu agencia está en verificación');
    expect(within(region).getByRole('link', { name: 'Crear un plan' }).getAttribute('href')).toBe('#/planes/nuevo');
  });
});

describe('ResumenPage · cifras del período', () => {
  const paid = [
    rioSale({ booking_id: 'a', pax: 2, monto_total: 200000, comision: 24000, saldo_agencia: 176000 }),
    rioSale({ booking_id: 'b', pax: 3, monto_total: 300000, booking_estado: 'pendiente_pago' }),
  ];

  it('cinco cifras: salidas, viajeros, pagos pendientes, lo que te corresponde y el próximo pago', async () => {
    load({ sales: paid }, { settlements: [settlement({ monto_a_pagar: 2151600 })] });
    const { container } = await renderPage();
    expect([...container.querySelectorAll('[data-figures] dt')].map((x) => text(x))).toEqual([
      'Salidas',
      'Viajeros',
      'Pagos pendientes',
      'Te corresponde',
      'Próximo pago',
    ]);
    expect(figure(container, 'Salidas')).toEqual({ value: '5', sub: '0 ya salieron · 5 próximas' });
    expect(figure(container, 'Viajeros')).toEqual({ value: '19', sub: '16 % de 120 cupos' });
    expect(figure(container, 'Pagos pendientes')).toEqual({ value: '3 personas', sub: `${money(300000)} por cobrar` });
    expect(figure(container, 'Te corresponde')).toEqual({ value: money(176000), sub: `Vendido ${money(200000)} · comisión 12 %` });
  });

  it('el próximo pago: el día, el monto y el enlace a las liquidaciones', async () => {
    load({}, { settlements: [settlement({ monto_a_pagar: 2151600 })] });
    const { container } = await renderPage();
    const c = figure(container, 'Próximo pago');
    expect(c.value).toBe('lun 9 nov');
    expect(norm(c.sub)).toBe(`${norm(cop(2151600))} · Ver liquidaciones`);
    expect(screen.getByRole('link', { name: 'Ver liquidaciones' }).getAttribute('href')).toBe('#/liquidaciones');
  });

  it('la comisión sale de la agencia', async () => {
    load({ agency: agency({ comision_pct: 15 }), sales: paid });
    const { container } = await renderPage();
    expect(figure(container, 'Te corresponde').sub).toContain('comisión 15 %');
  });

  it('sin ventas ni pagos lo dice en lenguaje simple', async () => {
    load({}, { settlements: [] });
    const { container } = await renderPage();
    expect(figure(container, 'Pagos pendientes')).toEqual({ value: '0 personas', sub: 'Todo pagado' });
    expect(figure(container, 'Te corresponde')).toEqual({ value: money(0), sub: 'Aún sin reservas pagadas' });
    expect(figure(container, 'Próximo pago')).toMatchObject({ value: 'Sin pagos' });
    expect(container.querySelector('[data-figures]')!.textContent).toContain('No tienes pagos pendientes por ahora.');
  });

  it('si fallan los pagos, el resto sigue y lo avisa sin inventar nada', async () => {
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [rio, san], sales: paid });
    settlementsMock.mockRejectedValue(new Error('sin red'));
    accountsMock.mockRejectedValue(new Error('sin red'));
    reviewsMock.mockResolvedValue([]);
    const { container } = await renderPage();
    expect(figure(container, 'Próximo pago')).toMatchObject({ value: '—' });
    expect(container.querySelector('[data-figures]')!.textContent).toContain('No pudimos consultar tus pagos ahora.');
    expect(figure(container, 'Te corresponde').value).toBe(money(176000));
    expect(text(container)).not.toContain('Registrar cuenta');
  });
});

describe('ResumenPage · salidas del período', () => {
  it('por fecha y hora, con ocupación, viajeros, pendientes y vendido de cada una', async () => {
    load({ sales: [rioSale({ booking_id: 'a', monto_total: 200000 }), rioSale({ booking_id: 'b', pax: 3, monto_total: 300000, booking_estado: 'pendiente_pago' })] });
    const { container } = await renderPage();
    expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8', 'sr11', 'rc11']); // el 8 y el 11: San Rafael (06:00) antes que Río Claro (06:30)
    const cells = (id: string) => [...rowOf(container, id).querySelectorAll('td')];
    const [dateTime, planCell, occupancy, travelers, pending, sold] = cells('rc5');
    expect(text(dateTime.querySelector('b'))).toBe('jue 5 nov');
    expect(text(dateTime.querySelector('.figure'))).toBe('06:30');
    expect(text(planCell)).toBe('Río Claro 2 días con hospedaje');
    expect(text(occupancy)).toBe('5/24 cupos ocupados');
    expect((occupancy.querySelector('i') as HTMLElement).style.width).toBe('21%');
    expect(text(travelers)).toBe('5');
    expect(text(pending)).toBe('3');
    expect(text(sold)).toBe(money(200000));
    const [, , , travelers2, pending2, sold2] = cells('sr8');
    expect([text(travelers2), text(pending2), text(sold2)]).toEqual(['2', '0', money(0)]);
  });

  it('el encabezado dice el período y la tabla tiene su título para el lector de pantalla', async () => {
    load();
    const { container } = await renderPage();
    expect(screen.getByRole('heading', { name: 'Salidas del período' })).toBeTruthy();
    expect(text(container.querySelector('#h-departures')!.nextElementSibling)).toBe('Ordenadas por fecha · Noviembre de 2026');
    expect(screen.getByRole('table', { name: 'Salidas del período seleccionado, ordenadas por fecha' })).toBeTruthy();
    expect(within(screen.getByRole('table')).getAllByRole('columnheader').map((c) => text(c))).toEqual([
      'Fecha y hora',
      'Plan',
      'Ocupación',
      'Viajeros',
      'Pendientes',
      'Vendido',
    ]);
  });

  it('el pie suma las salidas, los viajeros, los pendientes y lo vendido de lo que se ve', async () => {
    load({ sales: [rioSale({ booking_id: 'a', monto_total: 200000 }), rioSale({ booking_id: 'b', pax: 3, booking_estado: 'pendiente_pago' })] });
    const { container } = await renderPage();
    const footer = [...container.querySelectorAll('tfoot td, tfoot th')].map((x) => text(x));
    // En el celular cada total lleva su nombre delante (la cabecera de la tabla no se ve).
    expect(footer.map((t) => t.replace(/^(Viajeros|Pendientes|Vendido) /, ''))).toEqual(['Total · 5 salidas', '19', '3', money(200000)]);
  });

  it('«Qué salidas ver»: próximas, ya salieron y todas, cada una con su cuenta; arranca en las próximas', async () => {
    const earlyToday = plan('Hoy temprano', [planDate({ id: 'h', fecha: '2026-11-03', cupo_total: 10, cupo_disponible: 6 })]); // 06:00: ya salió
    load({ plans: [earlyToday, rio, san] });
    const { container } = await renderPage();
    const group = screen.getByRole('group', { name: 'Qué salidas ver' });
    expect(within(group).getAllByRole('button').map((b) => [text(b), b.getAttribute('aria-pressed')])).toEqual([
      ['Próximas 5', 'true'],
      ['Ya salieron 1', 'false'],
      ['Todas 6', 'false'],
    ]);
    expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8', 'sr11', 'rc11']);

    await fireEvent.click(within(group).getByRole('button', { name: /Ya salieron/ }));
    expect(ids(container)).toEqual(['h']);
    expect(text(rowOf(container, 'h').querySelector('.pill-neutral'))).toBe('Salió');
    expect(text(rowOf(container, 'h').querySelector('.pill-today'))).toBe('Hoy');
    await fireEvent.click(within(group).getByRole('button', { name: /Todas/ }));
    expect(ids(container)).toEqual(['h', 'rc5', 'sr8', 'rc8', 'sr11', 'rc11']);
  });

  it('si en el período ya salió todo, arranca en «Ya salieron»', async () => {
    load({ plans: [plan('Pasado', [planDate({ id: 'p', fecha: '2026-11-02', cupo_total: 10, cupo_disponible: 5 })])] });
    const { container } = await renderPage();
    expect(ids(container)).toEqual(['p']);
    expect(within(screen.getByRole('group', { name: 'Qué salidas ver' })).getByRole('button', { name: /Ya salieron/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('una salida llena lo dice', async () => {
    load({ plans: [plan('Lleno', [planDate({ id: 'l', fecha: '2026-11-10', cupo_total: 10, cupo_disponible: 0 })])] });
    const { container } = await renderPage();
    expect(text(rowOf(container, 'l').querySelector('.pill-ok'))).toBe('Lleno');
    expect(text(rowOf(container, 'l').querySelectorAll('td')[2])).toContain('10/10');
  });

  it('una salida cancelada se marca «Cancelada» (con texto), sin «Salió» ni «Lleno», y no cuenta en las cifras', async () => {
    const cancelled = { cancelada_at: '2026-11-01T15:00:00+00:00', motivo_cancelacion: 'El río está crecido y no es seguro.' };
    load({
      plans: [
        plan('Con canceladas', [
          planDate({ id: 'c', fecha: '2026-11-10', cupo_total: 10, cupo_disponible: 10, ...cancelled }),
          planDate({ id: 'cp', fecha: '2026-11-02', cupo_total: 10, cupo_disponible: 0, ...cancelled }), // ya pasó
          planDate({ id: 'ok', fecha: '2026-11-12', cupo_total: 10, cupo_disponible: 6 }),
        ]),
      ],
    });
    const { container } = await renderPage();
    await fireEvent.click(within(screen.getByRole('group', { name: 'Qué salidas ver' })).getByRole('button', { name: /Todas/ }));
    expect(ids(container)).toEqual(['cp', 'c', 'ok']);
    expect([...rowOf(container, 'c').querySelectorAll('.pill')].map(text)).toEqual(['Cancelada']);
    expect([...rowOf(container, 'cp').querySelectorAll('.pill')].map(text)).toEqual(['Cancelada']);
    expect(figure(container, 'Salidas')).toEqual({ value: '1', sub: '0 ya salieron · 1 próxima' });
    expect(figure(container, 'Viajeros')).toEqual({ value: '4', sub: '40 % de 10 cupos' });
  });

  it('muestra 12 a la vez: «Mostrando 12 de 15», «Mostrar más» y el foco en la primera fila nueva', async () => {
    const many = plan(
      'Muchas',
      Array.from({ length: 15 }, (_, i) => planDate({ id: `m${i}`, fecha: `2026-11-${String(10 + i).padStart(2, '0')}`, cupo_total: 10, cupo_disponible: 5 })),
    );
    load({ plans: [many] });
    const { container } = await renderPage();
    expect(rows(container)).toHaveLength(12);
    expect(text(container.querySelector('[data-showing]'))).toBe('Mostrando 12 de 15 salidas');
    await fireEvent.click(screen.getByRole('button', { name: 'Mostrar más (3)' }));
    expect(rows(container)).toHaveLength(15);
    expect(text(container.querySelector('[data-showing]'))).toBe('Mostrando las 15 salidas de esta vista.');
    expect(screen.queryByRole('button', { name: /Mostrar más/ })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(planBtn(container, 'm12')));
    // El pie suma las 15, no solo las 12 primeras.
    expect(container.querySelector('tfoot th')!.textContent).toBe('Total · 15 salidas');
  });

  it('sin salidas en el período lo dice, con el motivo, y ofrece agregar fechas', async () => {
    load({ plans: [] });
    const { container } = await renderPage();
    expect(container.querySelector('table')).toBeNull();
    expect(text(container.querySelector('[data-empty]'))).toContain('No hay salidas de noviembre de 2026.');
    expect(within(container.querySelector('[data-empty]') as HTMLElement).getByRole('link', { name: 'Agregar fechas' }).getAttribute('href')).toBe('#/planes');
  });

  it('con salidas, pero ninguna del filtro: lo dice y «Ver todas» las muestra, con el foco en el filtro', async () => {
    load({ plans: [plan('Pasado', [planDate({ id: 'p', fecha: '2026-11-02', cupo_total: 10, cupo_disponible: 5 })])] });
    const { container } = await renderPage();
    await fireEvent.click(screen.getByRole('button', { name: /Próximas/ }));
    expect(text(container.querySelector('[data-empty]'))).toContain('No hay salidas próximas en este período.');
    await fireEvent.click(screen.getByRole('button', { name: 'Ver todas (1)' }));
    expect(ids(container)).toEqual(['p']);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: /Todas/ })));
  });
});

describe('ResumenPage · quiénes van', () => {
  const BOOKINGS = [
    attendeeRow('rc5', 'b1', 'Laura V.', 2),
    attendeeRow('rc5', 'b2', 'Andrés M.', 3, 'pendiente_pago'),
    attendeeRow('sr8', 'b3', 'Natalia B.', 2),
  ];

  it('cada fila trae su botón «Ver quiénes van»; no se pide nada hasta abrirla', async () => {
    load({}, { bookings: BOOKINGS });
    const { container } = await renderPage();
    expect(attendeesMock).not.toHaveBeenCalled();
    expect(detail(container)).toBeNull();
    const b = planBtn(container, 'rc5');
    expect(b.getAttribute('aria-label')).toBe('Río Claro 2 días con hospedaje, Jueves 5 de noviembre. Ver quiénes van');
    expect(b.getAttribute('aria-expanded')).toBe('false');
  });

  it('cada fila trae «Abrir salida», que lleva a la página de esa fecha sin pedir nada todavía', async () => {
    load({}, { bookings: BOOKINGS });
    const { container } = await renderPage();
    const link = within(rowOf(container, 'rc5')).getByRole('link', { name: /^Abrir salida/ });
    expect(link.getAttribute('href')).toBe('#/salidas/rc5');
    expect(text(link)).toBe('Abrir salida');
    expect(link.getAttribute('aria-label')).toBe('Abrir salida de Río Claro 2 días con hospedaje, Jueves 5 de noviembre');
    expect(attendeesMock).not.toHaveBeenCalled();
    expect(within(rowOf(container, 'sr8')).getByRole('link', { name: /^Abrir salida/ }).getAttribute('href')).toBe('#/salidas/sr8');
  });

  it('al abrirla pide solo esa salida y muestra plan, día, hora, cupos y las reservas', async () => {
    load({}, { bookings: BOOKINGS });
    const { container } = await renderPage();
    await fireEvent.click(planBtn(container, 'rc5'));
    expect(planBtn(container, 'rc5').getAttribute('aria-expanded')).toBe('true');
    expect(attendeesMock).toHaveBeenCalledTimes(1);
    expect(attendeesMock).toHaveBeenCalledWith(['rc5']);
    await waitFor(() => expect(within(detail(container)!).getByText('Laura V.')).toBeTruthy());
    const d = detail(container)!;
    expect(d.previousElementSibling).toBe(rowOf(container, 'rc5')); // justo bajo su fila
    expect(d.id).toBe(planBtn(container, 'rc5').getAttribute('aria-controls'));
    expect(text(d.querySelector('[data-attendees-date]'))).toBe('Quiénes van · Río Claro 2 días con hospedaje, Jueves 5 de noviembre, sale a las 06:30');
    expect(text(d.querySelector('[data-attendees-spots]'))).toBe('5 de 24 cupos reservados · 19 libres');
  });

  it('lista las reservas con nombre corto y personas; la que no ha pagado lo dice, la confirmada no', async () => {
    load({}, { bookings: BOOKINGS });
    const { container } = await renderPage();
    await fireEvent.click(planBtn(container, 'rc5'));
    await waitFor(() => expect(within(detail(container)!).getByText('Laura V.')).toBeTruthy());
    expect([...detail(container)!.querySelectorAll('[data-booking]')].map((f) => text(f))).toEqual([
      'Laura V. 2 personas',
      'Andrés M. pendiente de pago 3 personas',
    ]);
    expect(detail(container)!.querySelectorAll('[data-pending]')).toHaveLength(1);
  });

  it('agrupa por fecha: cada salida muestra solo sus reservas, y abrir otra cierra la anterior', async () => {
    load({}, { bookings: BOOKINGS });
    const { container } = await renderPage();
    await fireEvent.click(planBtn(container, 'rc5'));
    await waitFor(() => expect(within(detail(container)!).getByText('Laura V.')).toBeTruthy());
    await fireEvent.click(planBtn(container, 'sr8'));
    expect(container.querySelectorAll('[data-detail]')).toHaveLength(1);
    expect(planBtn(container, 'rc5').getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect([...detail(container)!.querySelectorAll('[data-booking]')].map((f) => text(f))).toEqual(['Natalia B. 2 personas']));
    expect(attendeesMock).toHaveBeenLastCalledWith(['sr8']);
    expect(text(detail(container)!.querySelector('[data-attendees-date]'))).toContain('Domingo 8 de noviembre, sale a las 06:00');
    expect(text(detail(container)!.querySelector('[data-attendees-spots]'))).toBe('2 de 24 cupos reservados · 22 libres');
  });

  it('el mismo botón la cierra', async () => {
    load({}, { bookings: BOOKINGS });
    const { container } = await renderPage();
    await fireEvent.click(planBtn(container, 'rc5'));
    expect(detail(container)).not.toBeNull();
    await fireEvent.click(planBtn(container, 'rc5'));
    expect(detail(container)).toBeNull();
    expect(planBtn(container, 'rc5').getAttribute('aria-expanded')).toBe('false');
  });

  it('una persona va en singular', async () => {
    load({}, { bookings: [attendeeRow('rc5', 'b1', 'Laura V.', 1)] });
    const { container } = await renderPage();
    await fireEvent.click(planBtn(container, 'rc5'));
    await waitFor(() => expect(within(detail(container)!).getByText('Laura V.')).toBeTruthy());
    expect(text(detail(container)!.querySelector('[data-pax]'))).toBe('1 persona');
  });

  it('una salida sin reservas dice «Aún nadie reservó esta salida»', async () => {
    load({}, { bookings: [] });
    const { container } = await renderPage();
    await fireEvent.click(planBtn(container, 'rc5'));
    await waitFor(() => expect(detail(container)!.querySelector('[data-attendees-empty]')).not.toBeNull());
    expect(text(detail(container)!.querySelector('[data-attendees-empty]'))).toBe('Aún nadie reservó esta salida');
    expect(detail(container)!.querySelector('[data-bookings]')).toBeNull();
  });

  it('si falla muestra el error con «Reintentar», que vuelve a pedir la misma salida', async () => {
    load({}, { bookings: BOOKINGS });
    attendeesMock.mockRejectedValueOnce(new Error('sin red'));
    const { container } = await renderPage();
    await fireEvent.click(planBtn(container, 'rc5'));
    await waitFor(() => expect(detail(container)!.querySelector('[data-attendees-error]')).not.toBeNull());
    expect(within(detail(container)!).getByRole('alert').textContent).toContain('No pudimos cargar quiénes van.');
    await fireEvent.click(within(detail(container)!).getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(within(detail(container)!).getByText('Laura V.')).toBeTruthy());
    expect(attendeesMock).toHaveBeenCalledTimes(2);
    expect(attendeesMock).toHaveBeenLastCalledWith(['rc5']);
    expect(detail(container)!.querySelector('[data-attendees-error]')).toBeNull();
  });

  it('una respuesta tardía de una apertura anterior no pisa la de la que se está viendo', async () => {
    load();
    let late!: (f: Attendee[]) => void;
    attendeesMock.mockReturnValueOnce(new Promise((r) => (late = r)));
    attendeesMock.mockResolvedValueOnce([attendeeRow('rc5', 'z', 'Felipe R.', 3)]);
    const { container } = await renderPage();
    await fireEvent.click(planBtn(container, 'rc5')); // la primera petición no responde
    await fireEvent.click(planBtn(container, 'rc5')); // se cierra
    await fireEvent.click(planBtn(container, 'rc5')); // se reabre: segunda petición
    await waitFor(() => expect(within(detail(container)!).getByText('Felipe R.')).toBeTruthy());
    late([attendeeRow('rc5', 'tarde', 'Tardía T.', 1)]);
    await new Promise((r) => setTimeout(r, 0));
    expect(within(detail(container)!).queryByText('Tardía T.')).toBeNull();
    expect(within(detail(container)!).getByText('Felipe R.')).toBeTruthy();
  });

  it('no hay hoja ni panel lateral: el detalle es el mismo en cualquier ancho', async () => {
    load({}, { bookings: BOOKINGS });
    const { container } = await renderPage();
    await fireEvent.click(planBtn(container, 'rc5'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(container.querySelector('[data-attendees]')).toBeNull();
  });
});

describe('ResumenPage · filtro de fecha', () => {
  it('un botón con el ícono de calendario nombra el período y abre el calendario', async () => {
    load();
    await renderPage();
    const b = trigger();
    expect(b.getAttribute('aria-label')).toBe('Filtrar por fecha. Período actual: Este mes · 1–30 nov');
    expect(b.getAttribute('aria-haspopup')).toBe('dialog');
    expect(b.getAttribute('aria-expanded')).toBe('false');
    expect(b.querySelector('svg')).not.toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();

    const d = await openCalendar();
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(within(d).getByRole('grid', { name: 'Noviembre de 2026' })).toBeTruthy();
    expect(b.getAttribute('aria-expanded')).toBe('true');
    expect(within(d).getByRole('button', { name: 'Este mes' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('con el período por defecto no hay nada que quitar', async () => {
    load();
    await renderPage();
    expect(screen.queryByRole('button', { name: 'Quitar el filtro de fecha' })).toBeNull();
  });

  it('al abrir, el foco entra en el calendario, en el primer día del período', async () => {
    load();
    await renderPage();
    await openCalendar();
    await waitFor(() => expect(document.activeElement).toBe(calendarDay('2026-11-01')));
  });

  it('el calendario marca la actividad de cada día con los viajeros de los cupos tomados, también en otros meses', async () => {
    load();
    await renderPage();
    const d = await openCalendar();
    expect(calendarDay('2026-11-05').getAttribute('aria-label')).toBe('Jueves 5 de noviembre: 1 salida, 5 viajeros');
    expect(calendarDay('2026-11-08').getAttribute('aria-label')).toBe('Domingo 8 de noviembre: 2 salidas, 5 viajeros'); // 3 + 2
    expect(calendarDay('2026-11-06').getAttribute('aria-label')).toBe('Viernes 6 de noviembre: sin salidas');
    expect(text(calendarDay('2026-11-11').querySelector('[data-travelers]'))).toBe('9'); // 4 + 5, nivel 1
    // Las ventas solo se piden del período, pero las salidas de diciembre ya están: el calendario las muestra sin pedir nada.
    await fireEvent.click(within(d).getByRole('button', { name: 'Mes siguiente' }));
    expect(calendarDay('2026-12-08').getAttribute('aria-label')).toBe('Martes 8 de diciembre: 1 salida, 14 viajeros');
    expect(calendarDay('2026-12-08').querySelector('[data-travelers]')!.getAttribute('data-level')).toBe('2');
    expect(agencySalesMock).not.toHaveBeenCalled();
    expect(text(document.querySelector('[data-week="2026-12-07"] [data-total]'))).toBe('14');
  });

  it('un atajo cambia el chip, cierra el calendario, devuelve el foco al botón y filtra las filas y las cifras', async () => {
    load({}, { byPeriod: [rioSale({ booking_id: 'a', pax: 2, monto_total: 200000, comision: 24000, saldo_agencia: 176000 })] });
    const { container } = await renderPage();
    expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8', 'sr11', 'rc11']);

    await choosePreset('Esta semana');
    expect(trigger().getAttribute('aria-label')).toBe('Filtrar por fecha. Período actual: Esta semana · 2–8 nov');
    expect(text(trigger())).toContain('Esta semana · 2–8 nov');
    expect(agencySalesMock).toHaveBeenCalledWith('ag-1', '2026-11-02', '2026-11-08');
    await waitFor(() => expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8']));
    expect(figure(container, 'Salidas')).toEqual({ value: '3', sub: '0 ya salieron · 3 próximas' });
    expect(figure(container, 'Viajeros')).toEqual({ value: '10', sub: '14 % de 72 cupos' });
    expect(figure(container, 'Te corresponde').value).toBe(money(176000));
    expect(text(container.querySelector('#h-departures')!.nextElementSibling)).toBe('Ordenadas por fecha · Del 2 al 8 de noviembre');
    expect(document.activeElement).toBe(trigger());
  });

  it('con un filtro aparece la equis; quitarlo vuelve al mes, pide sus ventas y deja el foco en el botón', async () => {
    load();
    const { container } = await renderPage();
    await choosePreset('Esta semana');
    await waitFor(() => expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8']));

    await fireEvent.click(screen.getByRole('button', { name: 'Quitar el filtro de fecha' }));
    expect(trigger().getAttribute('aria-label')).toBe('Filtrar por fecha. Período actual: Este mes · 1–30 nov');
    expect(agencySalesMock).toHaveBeenLastCalledWith('ag-1', '2026-11-01', '2026-11-30');
    await waitFor(() => expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8', 'sr11', 'rc11']));
    expect(screen.queryByRole('button', { name: 'Quitar el filtro de fecha' })).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('un día', async () => {
    load();
    const { container } = await renderPage();
    const d = await openCalendar();
    await fireEvent.click(calendarDay('2026-11-08'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(text(trigger())).toContain('dom 8 nov');
    expect(agencySalesMock).toHaveBeenCalledWith('ag-1', '2026-11-08', '2026-11-08');
    await waitFor(() => expect(ids(container)).toEqual(['sr8', 'rc8']));
    expect(d.isConnected).toBe(false);
  });

  it('una semana', async () => {
    load();
    const { container } = await renderPage();
    await openCalendar();
    await fireEvent.click(document.querySelector('[data-week="2026-11-09"]')!);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(text(trigger())).toContain('Semana 9–15 nov');
    expect(agencySalesMock).toHaveBeenCalledWith('ag-1', '2026-11-09', '2026-11-15');
    await waitFor(() => expect(ids(container)).toEqual(['sr11', 'rc11']));
  });

  it('un rango, y volver a abrir muestra marcado lo elegido', async () => {
    load();
    const { container } = await renderPage();
    const d = await openCalendar();
    await fireEvent.click(within(d).getByRole('button', { name: 'Elegir un rango de días' }));
    await fireEvent.click(calendarDay('2026-11-08'));
    expect(screen.queryByRole('dialog')).not.toBeNull(); // falta el último día
    await fireEvent.click(calendarDay('2026-11-05'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(text(trigger())).toContain('5–8 nov');
    expect(agencySalesMock).toHaveBeenCalledWith('ag-1', '2026-11-05', '2026-11-08');
    await waitFor(() => expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8']));

    await openCalendar();
    expect(['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-08', '2026-11-09'].map((f) => calendarDay(f).getAttribute('aria-pressed'))).toEqual(['false', 'true', 'true', 'true', 'false']);
  });

  it('otro mes: cambia el período y las ventas que se piden', async () => {
    load();
    await renderPage();
    const d = await openCalendar();
    await fireEvent.click(within(d).getByRole('button', { name: 'Mes siguiente' }));
    await fireEvent.click(calendarDay('2026-12-08'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(text(trigger())).toContain('mar 8 dic');
    expect(agencySalesMock).toHaveBeenCalledWith('ag-1', '2026-12-08', '2026-12-08');
  });

  it('Escape cierra el calendario y devuelve el foco al botón, sin cambiar nada', async () => {
    load();
    await renderPage();
    await openCalendar();
    await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(trigger());
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(agencySalesMock).not.toHaveBeenCalled();
  });

  it('el teclado: las flechas mueven el foco entre días y no eligen nada', async () => {
    load();
    await renderPage();
    await openCalendar();
    await waitFor(() => expect(document.activeElement).toBe(calendarDay('2026-11-01')));
    await fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    await waitFor(() => expect(document.activeElement).toBe(calendarDay('2026-11-08')));
    await fireEvent.keyDown(document.activeElement!, { key: 'PageDown' });
    await waitFor(() => expect(document.activeElement).toBe(calendarDay('2026-12-08')));
    expect(screen.queryByRole('dialog')).not.toBeNull();
    expect(agencySalesMock).not.toHaveBeenCalled();
  });

  it('el calendario es una hoja inferior en el celular: un diálogo modal con el mismo contenido', async () => {
    load();
    await renderPage();
    const d = await openCalendar();
    expect(d.className).toContain('rounded-t-leaf'); // hoja desde abajo; desde `sm` es una ventana centrada
    expect(d.parentElement!.className).toContain('place-items-end');
  });

  it('mientras llegan las ventas se siguen viendo las anteriores, se marca que se actualiza y el chip ya dice lo nuevo', async () => {
    load();
    let deliver!: (v: SaleRow[]) => void;
    agencySalesMock.mockReturnValue(new Promise((r) => (deliver = r)));
    const { container } = await renderPage();
    await choosePreset('Esta semana');

    expect(text(trigger())).toContain('Esta semana · 2–8 nov');
    expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8', 'sr11', 'rc11']); // todavía el mes
    expect(text(container.querySelector('#h-departures')!.nextElementSibling)).toBe('Ordenadas por fecha · Noviembre de 2026');
    expect(container.querySelectorAll('[aria-busy="true"]').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('status').some((s) => text(s) === 'Actualizando las cifras de Esta semana · 2–8 nov…')).toBe(true);

    deliver([]);
    await waitFor(() => expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8']));
    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(0);
    expect(screen.getAllByRole('status').every((s) => text(s) !== 'Actualizando las cifras de Esta semana · 2–8 nov…')).toBe(true);
  });

  it('si fallan las ventas del nuevo período: alerta con el motivo, lo anterior sigue visible y «Reintentar» lo vuelve a pedir', async () => {
    load();
    agencySalesMock.mockRejectedValueOnce(new Error('sin red'));
    const { container } = await renderPage();
    await choosePreset('Esta semana');
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toBe('No pudimos cargar las cifras de Esta semana · 2–8 nov: sin red Seguimos mostrando Este mes · 1–30 nov.');
    expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8', 'sr11', 'rc11']);
    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(0);

    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8']));
    expect(agencySalesMock).toHaveBeenCalledTimes(2);
    expect(agencySalesMock).toHaveBeenLastCalledWith('ag-1', '2026-11-02', '2026-11-08');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('una respuesta tardía de un período anterior no pisa la del que se eligió después', async () => {
    load();
    let late!: (v: SaleRow[]) => void;
    agencySalesMock.mockReturnValueOnce(new Promise((r) => (late = r)));
    agencySalesMock.mockResolvedValueOnce([rioSale({ booking_id: 'b', fecha: '2026-11-03', plan_titulo: 'Otro', monto_total: 1, comision: 0, saldo_agencia: 777000 })]);
    const { container } = await renderPage();
    await choosePreset('Esta semana'); // no responde
    await choosePreset('Hoy'); // responde primero
    await waitFor(() => expect(figure(container, 'Te corresponde').value).toBe(money(777000)));
    late([rioSale({ booking_id: 'a', saldo_agencia: 1, monto_total: 1 })]);
    await new Promise((r) => setTimeout(r, 0));
    expect(figure(container, 'Te corresponde').value).toBe(money(777000));
    expect(text(trigger())).toContain('Hoy · mar 3 nov');
  });

  it('elegir los mismos días que ya están cargados no vuelve a pedir ventas', async () => {
    load();
    await renderPage();
    const d = await openCalendar();
    // «Este mes» a mano: del 1 al 30 de noviembre.
    await fireEvent.click(within(d).getByRole('button', { name: 'Elegir un rango de días' }));
    await fireEvent.click(calendarDay('2026-11-01'));
    await fireEvent.click(calendarDay('2026-11-30'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(text(trigger())).toContain('1–30 nov');
    expect(agencySalesMock).not.toHaveBeenCalled();
  });

  it('un período sin salidas lo dice y «Quitar filtro» vuelve al mes', async () => {
    load();
    const { container } = await renderPage();
    await choosePreset('Hoy');
    await waitFor(() => expect(container.querySelector('[data-empty]')).not.toBeNull());
    expect(text(container.querySelector('[data-empty]'))).toContain('No hay salidas del martes 3 de noviembre.');
    expect(figure(container, 'Salidas')).toEqual({ value: '0', sub: 'Sin salidas en el período' });
    await fireEvent.click(within(container.querySelector('[data-empty]') as HTMLElement).getByRole('button', { name: 'Quitar filtro' }));
    await waitFor(() => expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8', 'sr11', 'rc11']));
    expect(trigger().getAttribute('aria-label')).toContain('Este mes');
  });

  it('el filtro «Qué salidas ver» y la fila abierta arrancan de nuevo con cada período', async () => {
    const earlyToday = plan('Hoy temprano', [planDate({ id: 'h', fecha: '2026-11-03', cupo_total: 10, cupo_disponible: 6 })]);
    load({ plans: [earlyToday, rio, san] });
    const { container } = await renderPage();
    await fireEvent.click(planBtn(container, 'rc5'));
    expect(detail(container)).not.toBeNull();
    await choosePreset('Hoy');
    await waitFor(() => expect(ids(container)).toEqual(['h'])); // solo salió una: arranca en «Ya salieron»
    expect(detail(container)).toBeNull();
    await choosePreset('Esta semana');
    await waitFor(() => expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8'])); // vuelve a «Próximas»
  });
});

describe('ResumenPage · tus planes', () => {
  it('por plan: viajeros, salidas y ocupación de las salidas del período, el que más tiene primero', async () => {
    load();
    const { container } = await renderPage();
    const section = container.querySelector('[data-your-plans]') as HTMLElement;
    expect(text(section.querySelector('h2'))).toBe('Tus planes');
    expect(text(section)).toContain('Viajeros por plan en el período');
    const items = [...section.querySelectorAll('li')].map((li) => text(li));
    expect(items).toEqual([
      'Río Claro 2 días con hospedaje 12 3 salidas · 17 % de los cupos',
      'Cascadas de San Rafael 7 2 salidas · 15 % de los cupos',
    ]);
    expect(section.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Río Claro 2 días con hospedaje: 12 viajeros en el período');
  });

  it('cambia con el período', async () => {
    load();
    const { container } = await renderPage();
    await choosePreset('Esta semana');
    await waitFor(() => expect(ids(container)).toEqual(['rc5', 'sr8', 'rc8']));
    const section = container.querySelector('[data-your-plans]') as HTMLElement;
    expect([...section.querySelectorAll('li')].map((li) => text(li))).toEqual([
      'Río Claro 2 días con hospedaje 8 2 salidas · 17 % de los cupos',
      'Cascadas de San Rafael 2 1 salida · 8 % de los cupos',
    ]);
  });

  it('«Ver todos» lleva a Planes y su nombre dice qué abre', async () => {
    load();
    const { container } = await renderPage();
    const section = container.querySelector('[data-your-plans]') as HTMLElement;
    const link = within(section).getByRole('link', { name: 'Ver todos los planes' });
    expect(link.getAttribute('href')).toBe('#/planes');
    expect(text(link)).toBe('Ver todos');
  });

  it('sin salidas en el período lo dice simple', async () => {
    load({ plans: [] });
    const { container } = await renderPage();
    expect(text(container.querySelector('[data-phrase]'))).toBe('Sin salidas en este período.');
  });
});

describe('ResumenPage · reseñas recientes', () => {
  it('pide las 3 últimas y muestra estrellas, texto, quién, plan y hace cuánto', async () => {
    load({}, {
      reviews: [
        review(),
        review({ nombre_corto: 'Laura V.', comentario: 'Paisajes de postal.', calificacion: 4, created_at: '2026-10-31T20:00:00Z' }),
        review({ nombre_corto: 'Daniela C.', comentario: null, plan_titulo: 'Cascadas de San Rafael', created_at: '2026-10-20T20:00:00Z' }),
      ],
    });
    const { container } = await renderPage();
    expect(reviewsMock).toHaveBeenCalledWith(3);
    const items = [...container.querySelectorAll('[data-review]')];
    expect(items.map((i) => text(i.querySelector('figcaption')))).toEqual([
      'Juan David Z. · Río Claro 2 días con hospedaje · ayer',
      'Laura V. · Río Claro 2 días con hospedaje · hace 3 días',
      'Daniela C. · Cascadas de San Rafael · hace 2 semanas',
    ]);
    expect(items.map((i) => i.querySelector('[role="img"]')!.getAttribute('aria-label'))).toEqual([
      '5 de 5 estrellas',
      '4 de 5 estrellas',
      '5 de 5 estrellas',
    ]);
    expect(items.map((i) => i.querySelector('blockquote')?.textContent ?? null)).toEqual([
      'Plan muy bien armado',
      'Paisajes de postal.',
      null, // solo estrellas
    ]);
  });

  it('dice que no dependen del período y no cambian con él', async () => {
    load({}, { reviews: [review()] });
    const { container } = await renderPage();
    expect(text(container.querySelector('[data-reviews]'))).toContain('No dependen del período');
    await choosePreset('Hoy');
    expect(container.querySelectorAll('[data-review]')).toHaveLength(1);
    expect(reviewsMock).toHaveBeenCalledTimes(1);
  });

  it('«Ver todas» lleva a la página de reseñas y su nombre dice qué abre', async () => {
    load({}, { reviews: [review()] });
    const { container } = await renderPage();
    const section = container.querySelector('[data-reviews]') as HTMLElement;
    const link = within(section).getByRole('link', { name: 'Ver todas las reseñas' });
    expect(link.getAttribute('href')).toBe('#/resenas');
    expect(text(link)).toBe('Ver todas');
  });

  it('el enlace sigue ahí sin reseñas', async () => {
    load();
    const { container } = await renderPage();
    expect(within(container.querySelector('[data-reviews]') as HTMLElement).getByRole('link', { name: 'Ver todas las reseñas' })).toBeTruthy();
  });

  it('el enlace sigue ahí si no se pudieron consultar', async () => {
    load();
    reviewsMock.mockRejectedValue(new Error('sin red'));
    const { container } = await renderPage();
    expect(within(container.querySelector('[data-reviews]') as HTMLElement).getByRole('link', { name: 'Ver todas las reseñas' })).toBeTruthy();
  });

  it('sin reseñas lo dice simple', async () => {
    load();
    const { container } = await renderPage();
    expect(container.querySelectorAll('[data-review]')).toHaveLength(0);
    expect(text(container.querySelector('[data-no-reviews]'))).toContain('Aún no tienes reseñas');
  });

  it('si no se pudieron consultar, el resto sigue y lo avisa', async () => {
    load();
    reviewsMock.mockRejectedValue(new Error('sin red'));
    const { container } = await renderPage();
    expect(text(container.querySelector('[data-load-error]'))).toBe('No pudimos cargar las reseñas ahora.');
    expect(screen.getByRole('heading', { name: 'Tus planes' })).toBeTruthy();
  });
});

describe('ResumenPage · el día es el de Bogotá', () => {
  it('con el navegador ya en el día siguiente, el mes y «hoy» siguen siendo los de Bogotá', async () => {
    // 30-nov 23:30 en Bogotá = 1-dic 04:30 UTC: en Auckland ya es 1-dic por la tarde.
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 1, 4, 30)));
    const previous = Intl.DateTimeFormat().resolvedOptions().timeZone;
    process.env.TZ = 'Pacific/Auckland';
    try {
      load();
      const { container } = await renderPage();
      expect(mySalesMock).toHaveBeenCalledWith({ from: '2026-11-01', to: '2026-11-30' });
      expect(text(container.querySelector('time'))).toBe('Lunes 30 de noviembre de 2026');
      expect(trigger().getAttribute('aria-label')).toContain('Este mes · 1–30 nov');
    } finally {
      process.env.TZ = previous;
    }
  });
});

describe('ResumenPage · estados de carga', () => {
  it('sin agencia invita a registrarla', async () => {
    mySalesMock.mockResolvedValue({ agency: null, plans: [], sales: [] });
    render(<OverviewPage />);
    expect(await screen.findByText('Aún no tienes agencia')).toBeTruthy();
    expect(settlementsMock).not.toHaveBeenCalled();
    expect(reviewsMock).not.toHaveBeenCalled();
    expect(attendeesMock).not.toHaveBeenCalled();
  });

  it('si falla la carga muestra el error', async () => {
    mySalesMock.mockRejectedValue(new Error('sin red'));
    render(<OverviewPage />);
    expect(await screen.findByText('Sin conexión')).toBeTruthy();
    expect(screen.getByText('sin red')).toBeTruthy();
  });
});

describe('ResumenPage · al volver a la ventana', () => {
  it('vuelve a pedir las ventas del período que se ve, sin marcadores de carga, y muestra lo nuevo', async () => {
    load();
    const { container } = await renderPage();
    const yourPlans = () => [...(container.querySelector('[data-your-plans]') as HTMLElement).querySelectorAll('li')].map((li) => text(li));
    expect(yourPlans()[0]).toMatch(/^Río Claro 2 días con hospedaje 12 /);
    const firstRequest = mySalesMock.mock.calls[0][0];

    // Mientras la agencia miraba el celular, dos viajeros más reservaron la salida del 5.
    const rioWithSale = {
      ...rio,
      plan_dates: rio.plan_dates.map((d) => (d.id === 'rc5' ? { ...d, cupo_disponible: d.cupo_disponible - 2 } : d)),
    };
    mySalesMock.mockResolvedValue({ agency: agency(), plans: [rioWithSale, san], sales: [] });
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    await waitFor(() => expect(yourPlans()[0]).toMatch(/^Río Claro 2 días con hospedaje 14 /));
    expect(mySalesMock).toHaveBeenCalledTimes(2);
    expect(mySalesMock.mock.calls[1][0]).toEqual(firstRequest);
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });
});

describe('ResumenPage · «Actualizar datos»', () => {
  it('si falla lo avisa (la recarga se rechaza) y el Resumen sigue mostrando lo de antes', async () => {
    load();
    const { container } = await renderPage();
    const yourPlans = () => [...(container.querySelector('[data-your-plans]') as HTMLElement).querySelectorAll('li')].map((li) => text(li));
    const before = yourPlans();

    mySalesMock.mockRejectedValue(new Error('sin red'));
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 1 });
    });
    expect(yourPlans()).toEqual(before);
    expect(screen.queryByText('Sin conexión')).toBeNull();
  });

  it('tras un error de carga, una recarga que funciona trae todo el Resumen (también pagos y reseñas)', async () => {
    mySalesMock.mockRejectedValueOnce(new Error('sin red'));
    load({}, { reviews: [review()] });
    render(<OverviewPage />);
    expect(await screen.findByText('Sin conexión')).toBeTruthy();

    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(screen.queryByText('Sin conexión')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(settlementsMock).toHaveBeenCalledTimes(1);
    expect(reviewsMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });
});
