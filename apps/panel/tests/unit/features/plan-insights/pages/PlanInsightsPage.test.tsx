import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Plan } from '@/features/plans/model/plan';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import type { PlanInsights } from '@/features/plan-insights/api/plan-insights.api';
import { bookingTravelers, plan, planBuyer, planDate, text, TODAY_BOGOTA, traveler } from '@tests/fixtures';

vi.mock('@/features/plan-insights/api/plan-insights.api', () => ({
  planInsights: vi.fn(),
  bookingTravelers: vi.fn(),
}));
// «Fechas y cupos» tiene sus propias pruebas: aquí solo importa que se abra con el plan (y, si se pidió, en las salidas
// pasadas) y que al cerrarlo la página recargue.
vi.mock('@/features/plans/components/DatesModal', () => ({
  default: ({ plan: p, onClose, startAtPast }: { plan: Plan; onClose: () => void; startAtPast?: boolean }) => (
    <div role="dialog" aria-label={`Fechas y cupos de ${p.titulo}`} data-start-at-past={startAtPast ? 'true' : 'false'}>
      <button type="button" onClick={onClose}>
        Cerrar fechas
      </button>
    </div>
  ),
}));

import { planInsights, bookingTravelers as fetchDetails } from '@/features/plan-insights/api/plan-insights.api';
import PlanInsightsPage from '@/features/plan-insights/pages/PlanInsightsPage';

const insightsMock = vi.mocked(planInsights);
const detailsMock = vi.mocked(fetchDetails);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TODAY_BOGOTA); // domingo 25-oct-2026 12:00 en Bogotá
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.useRealTimers();
});

const comuna: Plan = {
  ...plan('Comuna 13 + cable tour', [
    planDate({ fecha: '2026-10-10', cupo_total: 10, cupo_disponible: 5 }), // ya salió: 50 %
    planDate({ fecha: '2026-11-06', cupo_total: 13, cupo_disponible: 9 }),
    planDate({ fecha: '2026-11-13', cupo_total: 24, cupo_disponible: 23 }),
    planDate({ fecha: '2026-11-20', cupo_total: 13, cupo_disponible: 13 }),
    planDate({ fecha: '2026-11-27', cupo_total: 13, cupo_disponible: 13 }),
  ]),
  id: 'p-1',
  categoria: 'urbano',
  duracion_texto: '5 horas',
  precio_cop: 129000,
  rating_promedio: 4.8,
  reviews_count: 4,
  hora_salida: '09:00:00',
  fotos: ['https://picsum.photos/seed/comuna/1200/800'],
};

const buyers = [
  // En «3 meses» (1-ago a 31-oct): Laura y Camilo pagaron, Valentina no ha pagado, Daniela canceló.
  planBuyer({ bookingId: 'b-laura', code: 'DIV-C13A27', shortName: 'Laura V.', planDateId: 'fecha-2026-11-06', date: '2026-11-06', pax: 2, amount: 258000, commission: 30960, agencyBalance: 227040, method: 'nequi', createdAt: '2026-10-05T15:00:00Z' }),
  planBuyer({ bookingId: 'b-valentina', code: 'DIV-C13A35', shortName: 'Valentina R.', planDateId: 'fecha-2026-11-06', date: '2026-11-06', pax: 2, amount: 258000, commission: 30960, agencyBalance: 227040, status: 'pendiente_pago', method: null, createdAt: '2026-10-20T15:00:00Z' }),
  planBuyer({ bookingId: 'b-camilo', code: 'DIV-C13A40', shortName: 'Camilo A.', planDateId: 'fecha-2026-11-13', date: '2026-11-13', pax: 1, amount: 129000, commission: 15480, agencyBalance: 113520, method: 'pse', createdAt: '2026-09-12T15:00:00Z' }),
  planBuyer({ bookingId: 'b-daniela', code: 'DIV-C13A19', shortName: 'Daniela T.', planDateId: 'fecha-2026-10-10', date: '2026-10-10', pax: 1, amount: 129000, commission: 15480, agencyBalance: 113520, status: 'cancelada', method: null, createdAt: '2026-09-20T15:00:00Z' }),
  // Más viejas: «6 meses» suma a Juliana; solo «Desde el inicio» suma a Mateo.
  planBuyer({ bookingId: 'b-juliana', code: 'DIV-OPIN0023', shortName: 'Juliana P.', planDateId: 'fecha-2026-10-10', date: '2026-10-10', pax: 2, amount: 258000, commission: 30960, agencyBalance: 227040, status: 'completada', method: 'tarjeta', createdAt: '2026-07-15T15:00:00Z' }),
  planBuyer({ bookingId: 'b-mateo', code: 'DIV-OPIN0026', shortName: 'Mateo C.', planDateId: 'fecha-2026-10-10', date: '2026-10-10', pax: 1, amount: 129000, commission: 15480, agencyBalance: 113520, status: 'completada', method: 'pse', createdAt: '2026-02-01T15:00:00Z' }),
];

const review: AgencyReview = {
  id: 'r-1',
  calificacion: 5,
  comentario: 'Súper recomendado, el guía llegó puntual.',
  nombre_corto: 'Andrés M.',
  plan_titulo: 'Comuna 13 + cable tour',
  created_at: '2026-10-20T10:00:00Z',
};

function insights(partial: Partial<PlanInsights> = {}): PlanInsights {
  return { plan: comuna, buyers, review, ...partial };
}

async function mount(data: PlanInsights | null = insights()) {
  insightsMock.mockResolvedValue(data);
  const view = render(<PlanInsightsPage planId="p-1" />);
  await waitFor(() => expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull());
  return view;
}

const section = (name: string | RegExp) => within(screen.getByRole('region', { name }));
const table = () => within(screen.getByRole('table', { name: /^Compradores del plan/ }));
const radio = (name: string) => screen.getByRole('radio', { name });

describe('Página del plan · cabecera', () => {
  it('mientras carga muestra marcadores de carga', () => {
    insightsMock.mockReturnValue(new Promise(() => {}));
    render(<PlanInsightsPage planId="p-1" />);
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('pide el plan por su id', async () => {
    await mount();
    expect(insightsMock).toHaveBeenCalledWith('p-1');
  });

  it('muestra volver a Planes, el título, el estado y la línea con lugar, duración, precio y calificación', async () => {
    await mount();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Comuna 13 + cable tour' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Planes' }).getAttribute('href')).toBe('#/planes');
    const header = screen.getByRole('banner');
    expect(text(header)).toContain('Publicado');
    expect(text(header)).toContain('Antioquia · 5 horas');
    expect(text(header)).toMatch(/\$\s?129\.000 por persona/);
    expect(within(header).getByRole('img', { name: '4,8 de 5 estrellas' })).toBeTruthy();
    expect(text(header)).toContain('4,8 (4 reseñas)');
  });

  it('un borrador lo dice y un plan sin reseñas escribe «Sin reseñas»', async () => {
    await mount(insights({ plan: { ...comuna, estado: 'borrador', rating_promedio: 0, reviews_count: 0 } }));
    const header = text(screen.getByRole('banner'));
    expect(header).toContain('Borrador');
    expect(header).toContain('Sin reseñas');
    expect(header).not.toContain('0,0');
  });

  it('«Editar plan» lleva al formulario y «Fechas y cupos» abre el diálogo del plan; al cerrarlo se recarga', async () => {
    await mount();
    expect(screen.getByRole('link', { name: 'Editar plan' }).getAttribute('href')).toBe('#/planes/editar/p-1');
    fireEvent.click(screen.getByRole('button', { name: 'Fechas y cupos' }));
    expect(screen.getByRole('dialog', { name: 'Fechas y cupos de Comuna 13 + cable tour' })).toBeTruthy();
    expect(insightsMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar fechas' }));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(insightsMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull(); // recargar no vuelve a los marcadores
  });
});

describe('Página del plan · estados', () => {
  it('un plan que no existe o no es de la agencia lo dice y ofrece volver a Planes', async () => {
    await mount(null);
    expect(screen.getByRole('heading', { name: 'No encontramos este plan' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Volver a Planes' }).getAttribute('href')).toBe('#/planes');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('si no se pudo cargar muestra el motivo y «Reintentar» vuelve a pedirlo', async () => {
    insightsMock.mockRejectedValueOnce(new Error('Failed to fetch'));
    render(<PlanInsightsPage planId="p-1" />);
    expect(await screen.findByRole('heading', { name: 'No pudimos cargar este plan' })).toBeTruthy();
    expect(text(document.body)).toContain('No hay conexión con el servidor.');
    insightsMock.mockResolvedValue(insights());
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Comuna 13 + cable tour' })).toBeTruthy();
    expect(insightsMock).toHaveBeenCalledTimes(2);
  });
});

describe('Página del plan · período y cifras', () => {
  it('«3 meses» viene elegido y la franja suma solo las reservas pagadas hechas en esos meses', async () => {
    await mount();
    expect(radio('3 meses').getAttribute('aria-checked')).toBe('true');
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['30 días', '3 meses', '6 meses', 'Desde el inicio']);
    const strip = text(document.querySelector('dl.strip'));
    expect(strip).toMatch(/Ventas pagadas \$\s?387\.000 2 reservas/);
    expect(strip).toContain('Viajeros 3');
    expect(strip).toMatch(/Comisión - \$\s?46\.440/);
    expect(strip).toMatch(/Saldo a recibir \$\s?340\.560/);
  });

  it('dice que cuenta las reservas hechas en el período', async () => {
    await mount();
    expect(text(document.body)).toContain('Cuenta las reservas hechas del 1 de agosto de 2026 al 31 de octubre de 2026.');
    fireEvent.click(radio('Desde el inicio'));
    expect(text(document.body)).toContain('Cuenta todas las reservas del plan, desde la primera.');
  });

  it('bajo la tabla dice qué reservas traen «Ver datos»: las confirmadas y las completadas hasta 30 días después del viaje', async () => {
    await mount();
    expect(text(document.body)).toContain(
      '«Ver datos» está en las reservas confirmadas y en las completadas hasta 30 días después del viaje.',
    );
  });

  it('cambiar el período cambia las cifras, la tabla y los gráficos', async () => {
    await mount();
    expect(table().getAllByRole('row')).toHaveLength(5); // cabecera + 4

    fireEvent.click(radio('6 meses'));
    expect(radio('6 meses').getAttribute('aria-checked')).toBe('true');
    expect(text(document.querySelector('dl.strip'))).toMatch(/Ventas pagadas \$\s?645\.000 3 reservas/);
    expect(table().getAllByRole('row')).toHaveLength(6);
    expect(table().getByText('Juliana P.')).toBeTruthy();

    fireEvent.click(radio('Desde el inicio'));
    expect(text(document.querySelector('dl.strip'))).toMatch(/Ventas pagadas \$\s?774\.000 4 reservas/);
    expect(table().getAllByRole('row')).toHaveLength(7);

    fireEvent.click(radio('30 días'));
    expect(text(document.querySelector('dl.strip'))).toMatch(/Ventas pagadas \$\s?258\.000 1 reserva/);
    expect(table().queryByText('Camilo A.')).toBeNull(); // reservó el 12-sep: fuera de los últimos 30 días
  });

  it('la ocupación promedio mide las salidas pasadas del período; sin ninguna, lo dice', async () => {
    await mount();
    expect(text(document.querySelector('dl.strip'))).toMatch(/Ocupación promedio 50\s%/);
    cleanup();
    await mount(insights({ plan: { ...comuna, plan_dates: comuna.plan_dates.slice(1) } }));
    const strip = text(document.querySelector('dl.strip'));
    expect(strip).toContain('Ocupación promedio —');
    expect(strip).toContain('Sin salidas pasadas');
  });
});

describe('Página del plan · próximas salidas', () => {
  it('lista las primeras tres con fecha, hora, ocupación y número de reservas, y ofrece ver todas', async () => {
    await mount();
    const departures = section('Próximas salidas');
    expect(departures.getAllByRole('heading', { level: 3 })).toHaveLength(3);
    const first = text(departures.getAllByRole('listitem')[0]);
    expect(first).toContain('Viernes 6 de noviembre');
    expect(first).toContain('9:00 a. m.');
    expect(first).toContain('4 de 13 ocupados');
    expect(first).toContain('9 libres');
    expect(first).toContain('2 reservas');
    expect(first).toContain('2 confirmados · 2 por pagar');
    const seats = departures.getByRole('meter', { name: '4 de 13 cupos ocupados' });
    expect(seats.getAttribute('aria-valuenow')).toBe('4');
    expect(seats.getAttribute('aria-valuemax')).toBe('13');
    expect(text(departures.getAllByRole('listitem')[1])).toContain('1 reserva');
    expect(text(departures.getAllByRole('listitem')[2])).toContain('0 reservas');
    fireEvent.click(departures.getByRole('button', { name: 'Ver todas las salidas' }));
    expect(screen.getByRole('dialog', { name: 'Fechas y cupos de Comuna 13 + cable tour' })).toBeTruthy();
  });

  it('el título de cada salida es un enlace «Abrir salida» a la página de esa fecha', async () => {
    await mount();
    const links = section('Próximas salidas').getAllByRole('link', { name: /^Abrir salida/ });
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#/salidas/fecha-2026-11-06', '#/salidas/fecha-2026-11-13', '#/salidas/fecha-2026-11-20']);
    expect(text(links[0])).toBe('Viernes 6 de noviembre');
    expect(links[0].getAttribute('aria-label')).toBe('Abrir salida del Viernes 6 de noviembre');
  });

  it('una salida llena lo dice en lugar de los cupos libres', async () => {
    const full = { ...comuna, plan_dates: comuna.plan_dates.map((d) => (d.fecha === '2026-11-06' ? { ...d, cupo_disponible: 0 } : d)) };
    await mount(insights({ plan: full }));
    const first = text(section('Próximas salidas').getAllByRole('listitem')[0]);
    expect(first).toContain('13 de 13 ocupados');
    expect(first).toContain('Lleno');
    expect(first).not.toContain('libres');
  });

  it('con tres o menos salidas no hace falta «Ver todas»', async () => {
    await mount(insights({ plan: { ...comuna, plan_dates: comuna.plan_dates.slice(0, 4) } }));
    expect(section('Próximas salidas').queryByRole('button', { name: 'Ver todas las salidas' })).toBeNull();
  });

  it('«Ver quiénes van» despliega a las personas de esa salida con nombre corto, personas, código y estado', async () => {
    await mount();
    const departures = section('Próximas salidas');
    expect(departures.queryByText('Laura V.')).toBeNull();
    const toggle = departures.getAllByRole('button', { name: 'Ver quiénes van' })[0];
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.textContent).toContain('Ocultar lista');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(toggle.getAttribute('aria-controls')!)).toBeTruthy();
    const list = within(departures.getByRole('list', { name: /^Quiénes van/ }));
    const people = list.getAllByRole('listitem');
    expect(people).toHaveLength(2);
    expect(text(people[0])).toContain('Laura V.');
    expect(text(people[0])).toContain('DIV-C13A27 · Nequi');
    expect(text(people[0])).toContain('2 personas');
    expect(text(people[0])).toContain('Confirmada');
    expect(text(people[1])).toContain('Valentina R.');
    expect(text(people[1])).toContain('Sin pago aún');
    expect(text(people[1])).toContain('Pendiente');
    fireEvent.click(toggle);
    expect(departures.queryByText('Laura V.')).toBeNull();
  });

  it('una salida sin reservas lo dice al desplegarla', async () => {
    await mount();
    const departures = section('Próximas salidas');
    fireEvent.click(departures.getAllByRole('button', { name: 'Ver quiénes van' })[2]);
    expect(text(departures.getByText(/Todavía nadie reserva esta salida/).parentElement)).toContain('Los 13 cupos siguen libres.');
  });

  it('sin salidas próximas dice qué hacer', async () => {
    await mount(insights({ plan: { ...comuna, plan_dates: comuna.plan_dates.slice(0, 1) } }));
    expect(text(section('Próximas salidas').getByText(/no tiene salidas próximas/i).parentElement)).toContain('Fechas y cupos');
  });

  it('las próximas salidas no dependen del período', async () => {
    await mount();
    fireEvent.click(radio('30 días'));
    expect(section('Próximas salidas').getAllByRole('heading', { level: 3 })).toHaveLength(3);
    fireEvent.click(section('Próximas salidas').getAllByRole('button', { name: 'Ver quiénes van' })[1]);
    expect(section('Próximas salidas').getByText('Camilo A.')).toBeTruthy(); // reservó hace más de 30 días y sigue yendo
  });
});

describe('Página del plan · salidas pasadas', () => {
  const filter = () => within(screen.getByRole('group', { name: 'Qué salidas ver' }));
  const showPast = () => fireEvent.click(filter().getByRole('button', { name: 'Ya salieron' }));
  const pressed = () => filter().getAllByRole('button').map((b) => b.getAttribute('aria-pressed'));
  /** Cuatro salidas que ya pasaron (de agosto a octubre) y una próxima. */
  const manyPast: Plan = {
    ...comuna,
    plan_dates: [
      planDate({ fecha: '2026-08-08' }),
      planDate({ fecha: '2026-09-19' }),
      planDate({ fecha: '2026-09-05' }),
      comuna.plan_dates[0],
      comuna.plan_dates[1],
    ],
  };

  it('el filtro «Qué salidas ver» ofrece «Próximas», que viene elegido, y «Ya salieron»', async () => {
    await mount();
    expect(filter().getAllByRole('button').map((b) => text(b))).toEqual(['Próximas', 'Ya salieron']);
    expect(pressed()).toEqual(['true', 'false']);
    showPast();
    expect(pressed()).toEqual(['false', 'true']);
  });

  it('«Ya salieron» lista las salidas pasadas con fecha, hora, ocupación y reservas, y la tarjeta lo dice en su título', async () => {
    await mount();
    showPast();
    expect(screen.queryByRole('region', { name: 'Próximas salidas' })).toBeNull();
    const past = section('Salidas pasadas');
    expect(text(screen.getByRole('region', { name: 'Salidas pasadas' }))).toContain('1 salida pasada');
    const items = past.getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(text(items[0])).toContain('Sábado 10 de octubre');
    expect(text(items[0])).toContain('9:00 a. m.');
    expect(text(items[0])).toContain('5 de 10 ocupados');
    expect(text(items[0])).toContain('5 libres');
    expect(text(items[0])).toContain('2 reservas'); // Juliana y Mateo: la cancelada de Daniela no cuenta
    expect(past.getByRole('meter', { name: '5 de 10 cupos ocupados' }).getAttribute('aria-valuenow')).toBe('5');
  });

  it('el título de una salida pasada también es un enlace «Abrir salida» a la página de esa fecha', async () => {
    await mount();
    showPast();
    const link = section('Salidas pasadas').getByRole('link', { name: 'Abrir salida del Sábado 10 de octubre' });
    expect(link.getAttribute('href')).toBe('#/salidas/fecha-2026-10-10');
    expect(text(link)).toBe('Sábado 10 de octubre');
  });

  it('«Ver quiénes fueron» despliega a las personas de esa salida; la reserva cancelada no aparece', async () => {
    await mount();
    showPast();
    const past = section('Salidas pasadas');
    expect(past.queryByRole('button', { name: 'Ver quiénes van' })).toBeNull();
    const toggle = past.getByRole('button', { name: 'Ver quiénes fueron' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.textContent).toContain('Ocultar lista');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const people = within(past.getByRole('list', { name: /^Quiénes fueron/ })).getAllByRole('listitem');
    expect(people).toHaveLength(2);
    expect(text(people[0])).toContain('Juliana P.');
    expect(text(people[0])).toContain('2 personas');
    expect(text(people[0])).toContain('Completada');
    expect(text(people[1])).toContain('Mateo C.');
    expect(past.queryByText('Daniela T.')).toBeNull();
  });

  it('«Ver datos» conserva su regla: solo en las reservas que todavía comparten sus datos', async () => {
    detailsMock.mockResolvedValue(bookingTravelers({ buyer: traveler({ fullName: 'Juliana Pérez Mesa' }), companions: [] }));
    // La de Mateo se completó hace más de 30 días: la base ya no comparte sus datos.
    await mount(insights({ buyers: buyers.map((b) => (b.bookingId === 'b-mateo' ? { ...b, detailsAvailable: false } : b)) }));
    showPast();
    const past = section('Salidas pasadas');
    fireEvent.click(past.getByRole('button', { name: 'Ver quiénes fueron' }));
    expect(past.queryByRole('button', { name: /Ver datos de Mateo C\./ })).toBeNull();
    await act(async () => {
      fireEvent.click(past.getByRole('button', { name: 'Ver datos de Juliana P.' }));
    });
    expect(detailsMock).toHaveBeenCalledWith('b-juliana');
    expect(past.getByText('Juliana Pérez Mesa')).toBeTruthy();
  });

  it('con más de tres muestra las tres más recientes, lo dice y «Ver todas las salidas» abre «Fechas y cupos»', async () => {
    await mount(insights({ plan: manyPast }));
    expect(section('Próximas salidas').queryByRole('button', { name: 'Ver todas las salidas' })).toBeNull(); // una sola próxima
    showPast();
    const past = section('Salidas pasadas');
    expect(past.getAllByRole('heading', { level: 3 }).map((h) => text(h))).toEqual([
      'Sábado 10 de octubre',
      'Sábado 19 de septiembre',
      'Sábado 5 de septiembre',
    ]);
    expect(text(screen.getByRole('region', { name: 'Salidas pasadas' }))).toContain('Las 3 más recientes de 4');
    fireEvent.click(past.getByRole('button', { name: 'Ver todas las salidas' }));
    expect(screen.getByRole('dialog', { name: 'Fechas y cupos de Comuna 13 + cable tour' })).toBeTruthy();
  });

  it('«Ver todas las salidas» desde «Ya salieron» abre «Fechas y cupos» en las salidas pasadas; desde la cabecera vuelve a abrir como siempre', async () => {
    await mount(insights({ plan: manyPast }));
    showPast();
    fireEvent.click(section('Salidas pasadas').getByRole('button', { name: 'Ver todas las salidas' }));
    expect(screen.getByRole('dialog').getAttribute('data-start-at-past')).toBe('true');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar fechas' }));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Fechas y cupos' }));
    expect(screen.getByRole('dialog').getAttribute('data-start-at-past')).toBe('false');
  });

  it('«Ver todas las salidas» desde «Próximas» abre «Fechas y cupos» con las pasadas plegadas', async () => {
    await mount();
    fireEvent.click(section('Próximas salidas').getByRole('button', { name: 'Ver todas las salidas' }));
    expect(screen.getByRole('dialog').getAttribute('data-start-at-past')).toBe('false');
  });

  it('de una salida pasada dice cuántos cupos se pagaron, no cuántos están «confirmados»', async () => {
    await mount();
    expect(text(section('Próximas salidas').getAllByRole('listitem')[0])).toContain('2 confirmados · 2 por pagar');
    showPast();
    const item = text(section('Salidas pasadas').getAllByRole('listitem')[0]);
    expect(item).toContain('3 pagados'); // Juliana (2) y Mateo (1), completadas
    expect(item).not.toContain('confirmados');
  });

  it('con tres o menos salidas pasadas no hace falta «Ver todas», aunque las próximas sí lo ofrezcan', async () => {
    await mount();
    expect(section('Próximas salidas').getByRole('button', { name: 'Ver todas las salidas' })).toBeTruthy();
    showPast();
    expect(section('Salidas pasadas').queryByRole('button', { name: 'Ver todas las salidas' })).toBeNull();
  });

  it('una salida pasada sin reservas lo dice al desplegarla, sin hablar de cupos que «siguen libres»', async () => {
    await mount(insights({ buyers: [] }));
    showPast();
    const past = section('Salidas pasadas');
    fireEvent.click(past.getByRole('button', { name: 'Ver quiénes fueron' }));
    expect(past.getByText('Nadie reservó esta salida.')).toBeTruthy();
    expect(text(screen.getByRole('region', { name: 'Salidas pasadas' }))).not.toContain('siguen libres');
  });

  it('un plan sin salidas pasadas lo dice', async () => {
    await mount(insights({ plan: { ...comuna, plan_dates: comuna.plan_dates.slice(1) } }));
    showPast();
    const past = section('Salidas pasadas');
    expect(past.getByText('Este plan todavía no tiene salidas pasadas.')).toBeTruthy();
    expect(past.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('«Próximas» vuelve a las próximas salidas', async () => {
    await mount();
    showPast();
    fireEvent.click(filter().getByRole('button', { name: 'Próximas' }));
    expect(screen.queryByRole('region', { name: 'Salidas pasadas' })).toBeNull();
    expect(section('Próximas salidas').getAllByRole('heading', { level: 3 })).toHaveLength(3);
  });
});

describe('Página del plan · gráficos y reseña', () => {
  it('«Ventas por mes» dibuja una barra por mes del viaje con lo pagado y sus reservas, y el total del período', async () => {
    await mount();
    const chart = section('Ventas por mes');
    expect(chart.getAllByRole('img').map((bar) => bar.getAttribute('aria-label'))).toEqual([expect.stringMatching(/^Noviembre 2026: \$\s?387\.000, 2 reservas$/)]);
    expect(text(screen.getByRole('region', { name: 'Ventas por mes' }))).toMatch(/Total del período · \$\s?387\.000 2 reservas/);
  });

  it('«Ventas por mes» resalta el mes de hoy con su cifra, rellena los meses sin ventas y gradúa el eje', async () => {
    // «Desde el inicio»: octubre (el mes de hoy) y noviembre, con $ 387.000 cada uno.
    await mount();
    fireEvent.click(radio('Desde el inicio'));
    const chart = section('Ventas por mes');
    const bars = chart.getAllByRole('img');
    expect(bars.map((bar) => bar.getAttribute('aria-label'))).toEqual([
      expect.stringMatching(/^Octubre 2026 \(este mes\): \$\s?387\.000, 2 reservas$/),
      expect.stringMatching(/^Noviembre 2026: \$\s?387\.000, 2 reservas$/),
    ]);
    expect(bars[0].className).toContain('bg-bar-hi');
    expect(bars[1].className).not.toContain('bg-bar-hi');
    expect(text(bars[0])).toMatch(/\$\s?387\.000oct · 2 reservas/); // el globo solo en la barra actual
    expect(text(bars[1])).toBe('');
    expect(text(chart.getByText('Total del período', { exact: false }).parentElement)).toMatch(/\$\s?774\.000 4 reservas/);
    // El eje: 387.000 sube a un tope de $ 400 mil en cuatro tramos.
    expect(text(screen.getByRole('region', { name: 'Ventas por mes' }))).toContain('$ 400 mil$ 300 mil$ 200 mil$ 100 mil0');
  });

  it('un mes sin ventas entre dos con ventas sale como una barra vacía para que el eje no engañe', async () => {
    const june = planBuyer({ bookingId: 'b-junio', shortName: 'Rosa M.', planDateId: 'fecha-2026-06-10', date: '2026-06-10', amount: 129000, createdAt: '2026-06-01T15:00:00Z' });
    await mount(insights({ buyers: [june, buyers[0]] }));
    fireEvent.click(radio('Desde el inicio'));
    const labels = section('Ventas por mes').getAllByRole('img').map((bar) => bar.getAttribute('aria-label'));
    expect(labels).toHaveLength(6); // jun, jul, ago, sep, oct y nov
    expect(labels[2]).toMatch(/^Agosto 2026: \$\s?0, 0 reservas$/);
  });

  it('«Medios de pago» cuenta las reservas pagadas por medio', async () => {
    await mount();
    const t = text(screen.getByRole('region', { name: 'Medios de pago' }));
    expect(t).toContain('Nequi');
    expect(t).toContain('PSE');
    expect(t).not.toContain('Tarjeta'); // Juliana (tarjeta) está fuera de «3 meses»
  });

  it('«Estado de las reservas» cuenta pagadas, pendientes de pago y canceladas', async () => {
    await mount();
    const items = section('Estado de las reservas')
      .getAllByRole('listitem')
      .map((li) => text(li));
    expect(items[0]).toMatch(/^Pagadas.*2$/);
    expect(items[1]).toMatch(/^Pendientes de pago.*\$\s?258\.000 sin cobrar.*1$/);
    expect(items[2]).toMatch(/^Canceladas.*1$/);
  });

  it('los gráficos sin datos del período dicen que no hay', async () => {
    await mount(insights({ buyers: [] }));
    expect(text(screen.getByRole('region', { name: 'Ventas por mes' }))).toContain('No hay ventas pagadas en este período.');
    expect(text(screen.getByRole('region', { name: 'Medios de pago' }))).toContain('No hay reservas pagadas en este período.');
  });

  it('«Última reseña» muestra las estrellas, el comentario y quién la escribió', async () => {
    await mount();
    const t = section('Última reseña');
    expect(t.getByRole('img', { name: '5 de 5 estrellas' })).toBeTruthy();
    expect(t.getByText('Súper recomendado, el guía llegó puntual.')).toBeTruthy();
    expect(t.getByText('Andrés M.')).toBeTruthy();
  });

  it('sin reseñas lo dice', async () => {
    await mount(insights({ review: null }));
    expect(text(screen.getByRole('region', { name: 'Última reseña' }))).toContain('Todavía no hay reseñas de este plan.');
  });
});

describe('Página del plan · compradores', () => {
  it('es una tabla con una fila por reserva del período, la más reciente primero tal como llega', async () => {
    await mount();
    const t = table();
    expect(screen.getByRole('table', { name: 'Compradores del plan Comuna 13 + cable tour: 4 reservas' })).toBeTruthy();
    // Seis columnas para caber junto a los paneles: el código va bajo el comprador y el medio de pago bajo el monto.
    expect(t.getAllByRole('columnheader').map((h) => text(h))).toEqual([
      'Comprador',
      'Fecha del viaje',
      'Personas',
      'Monto',
      'Estado',
      'Datos',
    ]);
    const rows = t.getAllByRole('row').slice(1);
    const buyerCells = rows.map((r) => text(r.querySelector('td')));
    ['Laura V.', 'Valentina R.', 'Camilo A.', 'Daniela T.'].forEach((name, i) => expect(buyerCells[i]).toContain(name));
    const laura = rows[0].querySelectorAll('td');
    expect(text(laura[0])).toMatch(/Laura V\.\s?DIV-C13A27$/);
    expect(text(laura[2])).toBe('2');
    expect(text(laura[3])).toMatch(/^\$\s?258\.000\s?Nequi$/);
    expect(text(laura[4])).toBe('Confirmada');
  });

  it('la reserva sin pagar o cancelada lo dice bajo el monto en vez de un medio de pago', async () => {
    await mount();
    const rows = table().getAllByRole('row').slice(1);
    expect(text(rows[1].querySelectorAll('td')[3])).toMatch(/Sin pago aún$/);
    expect(text(rows[3].querySelectorAll('td')[3])).toMatch(/No registrado$/);
  });

  it('el pie suma lo pagado y recuerda que lo demás no cuenta', async () => {
    await mount();
    expect(text(document.body)).toMatch(/Suman las pagadas \(confirmadas y completadas\): 2 reservas · 3 viajeros · \$\s?387\.000/);
  });

  it('sin reservas en el período explica por qué la tabla está vacía', async () => {
    await mount(insights({ buyers: [buyers[5]] }));
    expect(table().getByText('No hay reservas hechas en este período.')).toBeTruthy();
    fireEvent.click(radio('Desde el inicio'));
    expect(table().queryByText('No hay reservas hechas en este período.')).toBeNull();
  });

  describe('paginación', () => {
    // 16 reservas hechas en el período (de la 01 a la 16, la más reciente primero).
    const many = Array.from({ length: 16 }, (_, i) =>
      planBuyer({ bookingId: `b-${i + 1}`, shortName: `Comprador ${String(i + 1).padStart(2, '0')}`, createdAt: '2026-10-05T15:00:00Z' }),
    );
    const names = () => table().getAllByRole('row').slice(1).map((r) => text(r.querySelector('td')));

    it('muestra siete reservas por página, dice cuáles son y el total de la tabla sigue siendo el de todas', async () => {
      await mount(insights({ buyers: many }));
      expect(names()).toHaveLength(7);
      expect(names()[0]).toContain('Comprador 01');
      expect(names()[6]).toContain('Comprador 07');
      const buyersCard = section('Compradores');
      expect(buyersCard.getByText('1–7 de 16 reservas')).toBeTruthy();
      expect(buyersCard.getByText('Página 1 de 3')).toBeTruthy();
      expect(screen.getByRole('table', { name: 'Compradores del plan Comuna 13 + cable tour: 16 reservas' })).toBeTruthy();
      expect(text(buyersCard.getByText(/^Suman las pagadas/))).toContain('16 reservas · 32 viajeros');
    });

    it('«Página siguiente» y «Página anterior» pasan de página y se apagan en los extremos', async () => {
      await mount(insights({ buyers: many }));
      const buyersCard = section('Compradores');
      const previous = () => buyersCard.getByRole('button', { name: 'Página anterior' }) as HTMLButtonElement;
      const next = () => buyersCard.getByRole('button', { name: 'Página siguiente' }) as HTMLButtonElement;
      expect(previous().disabled).toBe(true);
      fireEvent.click(next());
      expect(names()[0]).toContain('Comprador 08');
      expect(buyersCard.getByText('8–14 de 16 reservas')).toBeTruthy();
      fireEvent.click(next());
      expect(names()).toHaveLength(2);
      expect(buyersCard.getByText('15–16 de 16 reservas')).toBeTruthy();
      expect(next().disabled).toBe(true);
      fireEvent.click(previous());
      expect(buyersCard.getByText('Página 2 de 3')).toBeTruthy();
    });

    it('cambiar el período vuelve a la primera página', async () => {
      await mount(insights({ buyers: many }));
      fireEvent.click(section('Compradores').getByRole('button', { name: 'Página siguiente' }));
      expect(section('Compradores').getByText('Página 2 de 3')).toBeTruthy();
      fireEvent.click(radio('6 meses'));
      expect(section('Compradores').getByText('Página 1 de 3')).toBeTruthy();
    });

    it('con siete reservas o menos no hay páginas que pasar, pero el rango se dice', async () => {
      await mount();
      expect(section('Compradores').getByText('1–4 de 4 reservas')).toBeTruthy();
      expect(section('Compradores').queryByRole('button', { name: 'Página siguiente' })).toBeNull();
    });
  });

  it('un plan sin ninguna reserva lo dice', async () => {
    await mount(insights({ buyers: [] }));
    expect(table().getByText('Este plan todavía no tiene compradores.')).toBeTruthy();
  });

  it('los encabezados siguen una jerarquía: un h1, secciones en h2 y salidas en h3', async () => {
    await mount();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => text(h))).toEqual([
      'Resumen de ventas',
      'Ventas por mes',
      'Estado de las reservas',
      'Medios de pago',
      'Compradores',
      'Próximas salidas',
      'Última reseña',
    ]);
  });
});

describe('Página del plan · «Ver datos»', () => {
  it('solo las reservas pagadas ofrecen «Ver datos»; la pendiente y la cancelada no', async () => {
    await mount();
    expect(table().getByRole('button', { name: 'Ver datos de Laura V.' })).toBeTruthy();
    expect(table().getByRole('button', { name: 'Ver datos de Camilo A.' })).toBeTruthy();
    expect(table().queryByRole('button', { name: /Ver datos de Valentina R\./ })).toBeNull();
    expect(table().queryByRole('button', { name: /Ver datos de Daniela T\./ })).toBeNull();
    fireEvent.click(section('Próximas salidas').getAllByRole('button', { name: 'Ver quiénes van' })[0]);
    expect(section('Próximas salidas').queryByRole('button', { name: /Ver datos de Valentina R\./ })).toBeNull();
    expect(detailsMock).not.toHaveBeenCalled(); // nada se pide hasta que se pulsa
  });

  it('en la tabla pide los datos de esa reserva una sola vez y los muestra bajo su fila con el propósito', async () => {
    detailsMock.mockResolvedValue(bookingTravelers());
    await mount();
    const button = table().getByRole('button', { name: 'Ver datos de Laura V.' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    await act(async () => {
      fireEvent.click(button);
    });
    expect(detailsMock).toHaveBeenCalledTimes(1);
    expect(detailsMock).toHaveBeenCalledWith('b-laura'); // viajeros_reserva se pide por reserva, nunca por plan

    const detail = within(screen.getByRole('region', { name: 'Datos completos de Laura V.' }));
    const pairs = detail.getAllByRole('term').map((dt) => [text(dt), text(dt.nextElementSibling)]);
    expect(pairs).toEqual([
      ['Nombre completo', 'Laura Vélez Restrepo'],
      ['Documento', 'CC 1.037.654.321'],
      ['Fecha de nacimiento', '14 de mar de 1996 (30 años)'],
      ['Teléfono', '300 482 1177'],
      ['Contacto de emergencia', '3115550101'],
      ['Correo', 'laura.velez@gmail.com'],
      // El acompañante, debajo de quien compra.
      ['Documento', 'CC 1.020.304.050'],
      ['Fecha de nacimiento', '2 de jul de 1994 (32 años)'],
      ['Celular', '3201112233'],
      ['Contacto de emergencia', '3115550101'],
    ]);
    expect(text(detail.getByRole('heading', { name: 'Acompañantes (1)' }))).toBe('Acompañantes (1)');
    expect(detail.getByText('Sebastián Vélez Ríos')).toBeTruthy();
    expect(text(screen.getByRole('region', { name: 'Datos completos de Laura V.' }))).toContain(
      'Datos compartidos para operar el viaje y el seguro (Ley 1581).',
    );
    expect(text(document.body)).not.toContain('Propuesta');
    // La fila de detalle va justo debajo de la de Laura y la tabla sigue entera.
    const rows = table().getAllByRole('row');
    expect(text(rows[1])).toContain('Laura V.');
    expect(rows[2].contains(screen.getByRole('region', { name: 'Datos completos de Laura V.' }))).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('teléfono y correo son texto plano: sin enlaces, sin chat y sin foto', async () => {
    detailsMock.mockResolvedValue(bookingTravelers());
    await mount();
    await act(async () => {
      fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    });
    const detail = screen.getByRole('region', { name: 'Datos completos de Laura V.' });
    expect(detail.querySelector('a, img, button')).toBeNull();
  });

  it('mientras llegan los datos lo avisa, y «Ocultar datos» los olvida: al volver a pedirlos se consultan de nuevo', async () => {
    let resolve!: (d: ReturnType<typeof bookingTravelers>) => void;
    detailsMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    await mount();
    fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    expect(screen.getByRole('status', { name: 'Cargando los datos de Laura V.' })).toBeTruthy();
    await act(async () => resolve(bookingTravelers()));
    expect(screen.queryByRole('status', { name: /Cargando los datos/ })).toBeNull();
    expect(text(document.body)).toContain('Laura Vélez Restrepo');

    fireEvent.click(table().getByRole('button', { name: 'Ocultar datos de Laura V.' }));
    expect(text(document.body)).not.toContain('Laura Vélez Restrepo');
    expect(screen.queryByRole('region', { name: 'Datos completos de Laura V.' })).toBeNull();
    expect(table().getByRole('button', { name: 'Ver datos de Laura V.' }).getAttribute('aria-expanded')).toBe('false');

    detailsMock.mockResolvedValueOnce(bookingTravelers({ buyer: traveler({ fullName: 'Laura V. Restrepo' }) }));
    await act(async () => {
      fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    });
    expect(detailsMock).toHaveBeenCalledTimes(2);
    expect(text(document.body)).toContain('Laura V. Restrepo');
  });

  it('ocultar mientras cargan descarta lo que llegue después', async () => {
    let resolve!: (d: ReturnType<typeof bookingTravelers>) => void;
    detailsMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    await mount();
    fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    fireEvent.click(table().getByRole('button', { name: 'Ocultar datos de Laura V.' }));
    await act(async () => resolve(bookingTravelers()));
    expect(text(document.body)).not.toContain('Laura Vélez Restrepo');
  });

  it('también se piden desde «Ver quiénes van», con el mismo id de reserva', async () => {
    detailsMock.mockResolvedValue(bookingTravelers({ buyer: traveler({ fullName: 'Camilo Agudelo Zapata', documentNumber: '98654120' }), companions: [] }));
    await mount();
    const departures = section('Próximas salidas');
    fireEvent.click(departures.getAllByRole('button', { name: 'Ver quiénes van' })[1]);
    await act(async () => {
      fireEvent.click(departures.getByRole('button', { name: 'Ver datos de Camilo A.' }));
    });
    expect(detailsMock).toHaveBeenCalledTimes(1);
    expect(detailsMock).toHaveBeenCalledWith('b-camilo');
    expect(departures.getByText('Camilo Agudelo Zapata')).toBeTruthy();
    expect(departures.getByText('CC 98.654.120')).toBeTruthy();
  });

  it('si no se pueden traer muestra el mensaje del error y «Reintentar» lo pide otra vez', async () => {
    detailsMock.mockRejectedValueOnce(new Error('DATOS_NO_DISPONIBLES'));
    await mount();
    await act(async () => {
      fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    });
    const detail = within(screen.getByRole('region', { name: 'Datos completos de Laura V.' }));
    expect(detail.getByRole('alert').textContent).toContain(
      'Los datos de este viajero no están disponibles: solo se comparten los de reservas pagadas de tus salidas.',
    );
    detailsMock.mockResolvedValueOnce(bookingTravelers());
    await act(async () => {
      fireEvent.click(detail.getByRole('button', { name: 'Reintentar' }));
    });
    expect(detailsMock).toHaveBeenCalledTimes(2);
    expect(text(document.body)).toContain('Laura Vélez Restrepo');
  });

  it('los acompañantes menores de edad a la fecha de la salida llevan «Menor de edad», con su documento «Registro civil» y celular «No registrado»', async () => {
    detailsMock.mockResolvedValue(
      bookingTravelers({
        companions: [
          traveler({ fullName: 'Mateo Vélez Ríos', documentType: 'rc', documentNumber: '1020304050', birthDate: '2015-05-20', phone: null }),
          traveler({ fullName: 'Sebastián Vélez Ríos', birthDate: '1994-07-02', email: null }),
        ],
      }),
    );
    await mount();
    await act(async () => {
      fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    });
    const detail = within(screen.getByRole('region', { name: 'Datos completos de Laura V.' }));
    expect(text(detail.getByRole('heading', { name: 'Acompañantes (2)' }))).toBe('Acompañantes (2)');
    const [minor, adult] = detail.getAllByRole('listitem');
    expect(text(minor)).toContain('Mateo Vélez Ríos');
    expect(text(minor)).toContain('Menor de edad');
    expect(text(minor)).toContain('Registro civil 1020304050');
    expect(text(minor)).toContain('20 de may de 2015 (11 años)');
    expect(within(minor).getAllByRole('term').map((dt) => [text(dt), text(dt.nextElementSibling)])).toContainEqual(['Celular', 'No registrado']);
    expect(text(adult)).toContain('Sebastián Vélez Ríos');
    expect(text(adult)).not.toContain('Menor de edad');
    expect(detail.getByText('Datos compartidos para operar el viaje y el seguro (Ley 1581).')).toBeTruthy();
  });

  it('la edad de un menor se mide a la fecha de la salida: quien cumple 18 antes del viaje ya no lleva la etiqueta', async () => {
    // La salida de Laura es el 2026-11-06; hoy es 25-oct-2026.
    detailsMock.mockResolvedValue(
      bookingTravelers({
        companions: [
          traveler({ fullName: 'Justo Antes', birthDate: '2008-11-07' }), // cumple 18 un día DESPUÉS de la salida
          traveler({ fullName: 'Justo Ese Día', birthDate: '2008-11-06' }), // cumple 18 el día de la salida
        ],
      }),
    );
    await mount();
    await act(async () => {
      fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    });
    const [before, sameDay] = within(screen.getByRole('region', { name: 'Datos completos de Laura V.' })).getAllByRole('listitem');
    expect(text(before)).toContain('Menor de edad');
    expect(text(sameDay)).not.toContain('Menor de edad');
  });

  it('una reserva vieja con menos acompañantes que pax - 1 avisa cuántos faltan', async () => {
    detailsMock.mockResolvedValue(bookingTravelers({ companions: [] }));
    await mount();
    await act(async () => {
      fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    });
    const detail = screen.getByRole('region', { name: 'Datos completos de Laura V.' });
    // Laura reservó para 2: falta 1 acompañante.
    expect(text(detail)).toContain('Faltan los datos de 1 acompañante: la reserva se hizo antes de que se pidieran.');
    expect(within(detail).queryByRole('heading', { name: /Acompañantes/ })).toBeNull();
  });

  it('con varios acompañantes faltantes lo dice en plural, y con todos presentes no avisa nada', async () => {
    detailsMock.mockResolvedValueOnce(bookingTravelers({ companions: [] }));
    // Laura reservó para 4 personas y no tiene ningún acompañante guardado: faltan 3.
    await mount(insights({ buyers: buyers.map((b) => (b.bookingId === 'b-laura' ? { ...b, pax: 4 } : b)) }));
    await act(async () => {
      fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    });
    expect(text(screen.getByRole('region', { name: 'Datos completos de Laura V.' }))).toContain(
      'Faltan los datos de 3 acompañantes: la reserva se hizo antes de que se pidieran.',
    );
    cleanup();
    detailsMock.mockResolvedValueOnce(bookingTravelers());
    await mount();
    await act(async () => {
      fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    });
    expect(text(document.body)).not.toContain('Faltan los datos');
  });

  it('el celular y el contacto de emergencia de todos son texto plano: sin enlaces, sin chat y sin foto', async () => {
    detailsMock.mockResolvedValue(bookingTravelers());
    await mount();
    await act(async () => {
      fireEvent.click(table().getByRole('button', { name: 'Ver datos de Laura V.' }));
    });
    expect(screen.getByRole('region', { name: 'Datos completos de Laura V.' }).querySelector('a, img, button')).toBeNull();
  });
});
