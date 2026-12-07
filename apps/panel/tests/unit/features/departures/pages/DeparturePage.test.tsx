import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { DepartureSheet } from '@/features/departures/model/departure';
import { agency, departureBooking, expiredDataDepartureBooking, pendingDepartureBooking, plan, planDate, text, TODAY_BOGOTA, traveler } from '@tests/fixtures';

vi.mock('@/features/departures/api/departures.api', () => ({
  departureSheet: vi.fn(),
  recordArrival: vi.fn(),
}));

import { departureSheet, recordArrival } from '@/features/departures/api/departures.api';
import DeparturePage from '@/features/departures/pages/DeparturePage';
import { refreshAll } from '@/shared/lib/useLiveRefresh';

const sheetMock = vi.mocked(departureSheet);
const arrivalMock = vi.mocked(recordArrival);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TODAY_BOGOTA); // domingo 25-oct-2026 12:00 en Bogotá
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.useRealTimers();
  // jsdom no trae las URL de objeto: solo existen mientras un test las instala.
  Reflect.deleteProperty(URL, 'createObjectURL');
  Reflect.deleteProperty(URL, 'revokeObjectURL');
});

const sebastian = traveler({
  fullName: 'Sebastián Vélez Ríos',
  documentNumber: '1020304050',
  birthDate: '1994-07-02',
  phone: '3201112233',
  email: null,
});
const laura = departureBooking({ bookingId: 'b-laura', code: 'DIV-C13A27', pax: 2, arrived: 1, companions: [sebastian] });
const camilo = departureBooking({
  bookingId: 'b-camilo',
  code: 'DIV-C13A40',
  pax: 3,
  buyer: traveler({
    fullName: 'Camilo Aristizábal Mejía',
    documentNumber: '98765432',
    birthDate: '1988-10-09',
    phone: '301 775 0912',
    emergencyPhone: '3002223344',
    email: 'camilo.aristi@gmail.com',
  }),
  companions: [],
});
const valentina = pendingDepartureBooking({ bookingId: 'b-valentina', code: 'DIV-C13A35', pax: 2 });

/** La salida de hoy (domingo 25-oct, 9:00 a. m.): 13 cupos, 9 ocupados. */
function sheet(partial: { date?: string; bookings?: DepartureSheet['bookings'] } = {}): DepartureSheet {
  const date = planDate({ id: 'f-1', plan_id: 'p-1', fecha: partial.date ?? '2026-10-25', cupo_total: 13, cupo_disponible: 4 });
  return {
    plan: {
      ...plan('Comuna 13 + cable tour', [date]),
      id: 'p-1',
      hora_salida: '09:00:00',
      destino: 'Medellín',
      categoria: 'urbano',
      duracion_texto: '5 horas',
      punto_encuentro: 'Estación San Javier, salida 2 (Metro línea J)',
      agencies: agency({ nombre: 'Aventuras Antioquia', numero_rnt: '123456' }),
    },
    date,
    bookings: partial.bookings ?? [laura, camilo, valentina],
  };
}

async function mount(data: DepartureSheet | null = sheet()) {
  sheetMock.mockResolvedValue(data);
  const view = render(<DeparturePage planDateId="f-1" />);
  await waitFor(() => expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull());
  return view;
}

const table = () => within(screen.getByRole('table', { name: /^Viajeros de la salida/ }));
const rowOf = (code: string) => table().getAllByRole('row').find((r) => text(r).includes(code))!;
const footer = () => text(screen.getByTestId('departure-totals'));

describe('Página de la salida · carga', () => {
  it('mientras carga muestra marcadores de carga y pide la salida por su id', async () => {
    sheetMock.mockReturnValue(new Promise(() => {}));
    render(<DeparturePage planDateId="f-1" />);
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeTruthy();
    expect(sheetMock).toHaveBeenCalledWith('f-1');
  });

  it('una salida que no es de la agencia (o no existe) dice «No encontramos esta salida» y vuelve a Planes', async () => {
    await mount(null);
    expect(screen.getByRole('heading', { name: 'No encontramos esta salida' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Volver a Planes' }).getAttribute('href')).toBe('#/planes');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('si falla la carga lo dice con el motivo y «Reintentar» vuelve a pedirla', async () => {
    sheetMock.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue(sheet());
    render(<DeparturePage planDateId="f-1" />);
    expect(await screen.findByText('No hay conexión con el servidor. Verifica que el backend esté encendido.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('table', { name: /^Viajeros de la salida/ })).toBeTruthy();
    expect(sheetMock).toHaveBeenCalledTimes(2);
  });
});

describe('Página de la salida · cabecera', () => {
  it('muestra las migas, la fecha y la hora grandes, el plan, el punto de encuentro y los cupos', async () => {
    await mount();
    const crumbs = within(screen.getByRole('navigation', { name: 'Ruta de navegación' }));
    expect(crumbs.getByRole('link', { name: 'Planes' }).getAttribute('href')).toBe('#/planes');
    expect(crumbs.getByRole('link', { name: 'Comuna 13 + cable tour' }).getAttribute('href')).toBe('#/planes/p-1');
    expect(crumbs.getByText(/dom,? 25 (de )?oct/).getAttribute('aria-current')).toBe('page');

    const title = screen.getByRole('heading', { level: 1 });
    expect(text(title)).toMatch(/^Salida del dom,? 25 (de )?oct · 9:00 a\. m\.$/);
    expect(screen.getAllByRole('link', { name: 'Comuna 13 + cable tour' }).every((a) => a.getAttribute('href') === '#/planes/p-1')).toBe(true);
    expect(screen.getAllByText(/Punto de encuentro: Estación San Javier, salida 2 \(Metro línea J\)/).length).toBeGreaterThan(0);
    expect(screen.getByText('9 de 13 · 4 libres')).toBeTruthy();
    expect(screen.getByText('Hoy')).toBeTruthy();
  });

  it('antes de la salida dice cuántos días faltan y después, «Ya salió»', async () => {
    await mount(sheet({ date: '2026-10-30' }));
    expect(screen.getByText('Faltan 5 días')).toBeTruthy();
    cleanup();
    await mount(sheet({ date: '2026-10-20' }));
    expect(screen.getByText('Ya salió')).toBeTruthy();
  });

  it('una salida cancelada lo dice en lugar del estado de los días', async () => {
    const cancelled = sheet({ bookings: [] });
    await mount({ ...cancelled, date: { ...cancelled.date, cancelada_at: '2026-10-20T15:00:00Z', motivo_cancelacion: 'Río crecido' } });
    expect(screen.getByText('Cancelada')).toBeTruthy();
    expect(screen.queryByText('Hoy')).toBeNull();
  });

  it('no ofrece «Enviar aviso» ni avisos: es de una fase posterior', async () => {
    await mount();
    expect(screen.queryByText(/Enviar aviso/)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Avisos' })).toBeNull();
  });
});

describe('Página de la salida · tabla de viajeros', () => {
  it('tiene título y una nota de qué datos se ven y cuáles no', async () => {
    await mount();
    expect(screen.getByRole('heading', { level: 2, name: 'Lista de viajeros' })).toBeTruthy();
    expect(screen.getByText(/solo de reservas pagadas\. Las pendientes de pago muestran solo el nombre corto/)).toBeTruthy();
    expect(table().getAllByRole('columnheader').map((c) => text(c))).toEqual([
      'Viajero',
      'Personas',
      'Documento',
      'Edad',
      'Contacto',
      'Emergencia',
      'Estado',
      'Llegada',
    ]);
  });

  it('una fila por reserva pagada: nombre completo, código, personas, documento, edad, contacto, emergencia y estado', async () => {
    await mount();
    const row = text(rowOf('DIV-C13A27'));
    expect(row).toContain('Laura Vélez Restrepo');
    expect(row).toContain('DIV-C13A27');
    expect(row).toContain('CC 1.037.654.321');
    expect(row).toContain('30 años');
    expect(row).toContain('300 482 1177');
    expect(row).toContain('laura.velez@gmail.com');
    expect(row).toContain('3115550101');
    expect(row).toContain('Confirmada');
  });

  it('el acompañante va debajo de quien compra, con su documento, edad y contacto', async () => {
    await mount();
    const companions = screen.getByRole('list', { name: 'Acompañantes de Laura Vélez Restrepo' });
    const item = text(within(companions).getByRole('listitem'));
    expect(item).toContain('Sebastián Vélez Ríos');
    expect(item).toContain('Acompañante');
    expect(item).toContain('CC 1.020.304.050');
    expect(item).toContain('32 años');
    expect(item).toContain('3201112233');
    // Va justo después de la fila de su reserva.
    expect(rowOf('DIV-C13A27').nextElementSibling?.contains(companions)).toBe(true);
  });

  it('la edad es la del día de la salida y a quien aún no cumple 18 se le marca «Menor de edad»', async () => {
    const child = traveler({ fullName: 'Mateo Vélez', documentType: 'rc', documentNumber: '1100', birthDate: '2008-10-26' });
    await mount(sheet({ bookings: [departureBooking({ bookingId: 'b-1', companions: [child] })] }));
    const item = text(within(screen.getByRole('list', { name: /^Acompañantes de/ })).getByRole('listitem'));
    expect(item).toContain('17 años');
    expect(item).toContain('Menor de edad');
    expect(item).toContain('Registro civil 1100');
    expect(text(rowOf('DIV-b-1'))).not.toContain('Menor de edad');
  });

  it('una reserva vieja sin todos sus acompañantes dice cuántos faltan', async () => {
    await mount();
    expect(text(rowOf('DIV-C13A40').nextElementSibling)).toContain('Faltan los datos de 2 acompañantes');
    expect(text(rowOf('DIV-C13A27').nextElementSibling)).not.toContain('Faltan los datos');
  });

  it('una reserva sin pagar muestra solo el nombre corto, «Sin datos hasta que pague» y no tiene check-in', async () => {
    await mount();
    const row = rowOf('DIV-C13A35');
    expect(text(row)).toContain('Valentina R.');
    expect(text(row)).toContain('Sin check-in hasta que pague');
    expect(text(row)).toContain('Pendiente');
    expect(text(row.nextElementSibling)).toBe('Sin datos hasta que pague. No está en la lista del seguro.');
    expect(within(row).queryByRole('button')).toBeNull();
    expect(text(row)).not.toContain('CC ');
  });

  it('una reserva pagada cuyos datos ya no se comparten no dice «hasta que pague»: explica los 30 días y no pide acompañantes', async () => {
    const old = expiredDataDepartureBooking({ bookingId: 'b-vieja', code: 'DIV-OLD1', pax: 3 });
    await mount(sheet({ date: '2026-10-20', bookings: [old] }));
    const row = rowOf('DIV-OLD1');
    expect(text(row)).toContain('Completada');
    expect(text(row)).toContain('El check-in se cerró: solo se puede registrar hasta 2 días después de la salida.');
    expect(text(row.nextElementSibling)).toBe('Datos no disponibles: se comparten hasta 30 días después del viaje.');
    expect(within(row).queryByRole('button')).toBeNull();
    expect(screen.queryByText(/hasta que pague/)).toBeNull();
    expect(screen.queryByText(/acompañantes por registrar/)).toBeNull();
    expect(footer()).toBe('3 viajeros confirmados · 0 de 3 llegaron · 0 por pagar');
  });

  it('una reserva sin pagar conserva sus textos «hasta que pague» aunque haya otra pagada sin datos', async () => {
    const old = expiredDataDepartureBooking({ bookingId: 'b-vieja', code: 'DIV-OLD1', pax: 1 });
    await mount(sheet({ bookings: [old, valentina] }));
    expect(text(rowOf('DIV-C13A35'))).toContain('Sin check-in hasta que pague');
    expect(text(rowOf('DIV-C13A35').nextElementSibling)).toBe('Sin datos hasta que pague. No está en la lista del seguro.');
  });

  it('una cuenta borrada llega como «Viajero» sin ningún dato personal: la fila se dibuja con «—» y sin romper', async () => {
    const deleted = departureBooking({
      bookingId: 'b-borrada',
      code: 'DIV-DEL1',
      pax: 1,
      companions: [],
      buyer: traveler({ fullName: 'Viajero', documentType: null, documentNumber: null, birthDate: null, phone: null, emergencyPhone: null, email: null }),
    });
    await mount(sheet({ bookings: [deleted] }));
    const row = text(rowOf('DIV-DEL1'));
    expect(row).toContain('Viajero');
    expect(row).toContain('DIV-DEL1');
    expect(row).toContain('No registrado');
    expect(row).toContain('No registrada');
    expect(screen.getByRole('group', { name: 'Llegadas de Viajero' })).toBeTruthy();
    expect(footer()).toBe('1 viajero confirmado · 0 de 1 llegaron · 0 por pagar');
  });

  it('avisa cuántos acompañantes faltan y a cuántos viajeros confirmados llega la lista del seguro', async () => {
    await mount();
    expect(screen.getByText(/Faltan 2 acompañantes por registrar: la lista y el seguro tienen a 3 de los 5 viajeros confirmados\./)).toBeTruthy();
  });

  it('sin acompañantes faltantes no muestra ese aviso', async () => {
    await mount(sheet({ bookings: [laura] }));
    expect(screen.queryByText(/acompañantes por registrar/)).toBeNull();
  });

  it('sin reservas dice que todavía nadie reserva', async () => {
    await mount(sheet({ bookings: [] }));
    expect(screen.getByText('Todavía nadie reserva esta salida.')).toBeTruthy();
  });

  it('el pie dice los viajeros confirmados, cuántos llegaron y cuántos faltan por pagar', async () => {
    await mount();
    expect(footer()).toBe('5 viajeros confirmados · 1 de 5 llegaron · 2 por pagar');
  });

  it('lleva la nota de la Ley 1581 junto a los datos', async () => {
    await mount();
    expect(screen.getByText('Datos compartidos para operar el viaje y el seguro (Ley 1581).')).toBeTruthy();
  });
});

describe('Página de la salida · check-in', () => {
  const plus = (name: string) => screen.getByRole('button', { name: `Llegó una persona más de ${name}` });
  const minus = (name: string) => screen.getByRole('button', { name: `Quitar una llegada de ${name}` });

  it('cada reserva pagada muestra «Llegaron N de M»; «Sin registrar» y «No se presentó» marcan el valor guardado', async () => {
    await mount();
    expect(text(screen.getByRole('group', { name: 'Llegadas de Laura Vélez Restrepo' }))).toContain('Llegaron 1 de 2');
    expect(text(screen.getByRole('group', { name: 'Llegadas de Camilo Aristizábal Mejía' }))).toContain('Llegaron 0 de 3');
    expect(screen.getByRole('button', { name: 'Sin registrar: Camilo Aristizábal Mejía' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Sin registrar: Laura Vélez Restrepo' }).getAttribute('aria-pressed')).toBe('false');
    expect(text(rowOf('DIV-C13A27'))).toContain('Falta 1');
  });

  it('«Llegó una persona más» guarda una llegada más, actualiza el total al instante y no repite el aviso de error', async () => {
    let finish: () => void = () => {};
    arrivalMock.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await mount();
    fireEvent.click(plus('Camilo Aristizábal Mejía'));
    expect(arrivalMock).toHaveBeenCalledWith('b-camilo', 1);
    // Antes de que responda la base ya se ve el cambio.
    expect(footer()).toBe('5 viajeros confirmados · 2 de 5 llegaron · 2 por pagar');
    expect(text(screen.getByRole('group', { name: 'Llegadas de Camilo Aristizábal Mejía' }))).toContain('Llegaron 1 de 3');
    await act(async () => finish());
    expect(footer()).toBe('5 viajeros confirmados · 2 de 5 llegaron · 2 por pagar');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('el botón de menos guarda una llegada menos y, desde cero o sin registrar, no hace nada', async () => {
    arrivalMock.mockResolvedValue();
    await mount();
    fireEvent.click(minus('Laura Vélez Restrepo'));
    expect(arrivalMock).toHaveBeenCalledWith('b-laura', 0);
    await waitFor(() => expect(footer()).toContain('0 de 5 llegaron'));
    arrivalMock.mockClear();
    expect(minus('Laura Vélez Restrepo').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(minus('Laura Vélez Restrepo'));
    fireEvent.click(minus('Camilo Aristizábal Mejía'));
    expect(arrivalMock).not.toHaveBeenCalled();
  });

  it('no deja pasar de las personas de la reserva', async () => {
    arrivalMock.mockResolvedValue();
    await mount();
    fireEvent.click(plus('Laura Vélez Restrepo'));
    await waitFor(() => expect(footer()).toContain('2 de 5 llegaron'));
    expect(plus('Laura Vélez Restrepo').getAttribute('aria-disabled')).toBe('true');
    arrivalMock.mockClear();
    fireEvent.click(plus('Laura Vélez Restrepo'));
    expect(arrivalMock).not.toHaveBeenCalled();
    expect(text(rowOf('DIV-C13A27'))).toContain('Llegaron todos');
  });

  it('«No se presentó» guarda 0 y «Sin registrar» guarda null', async () => {
    arrivalMock.mockResolvedValue();
    await mount();
    fireEvent.click(screen.getByRole('button', { name: 'No se presentó: Camilo Aristizábal Mejía' }));
    expect(arrivalMock).toHaveBeenLastCalledWith('b-camilo', 0);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'No se presentó: Camilo Aristizábal Mejía' }).getAttribute('aria-pressed')).toBe('true'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sin registrar: Laura Vélez Restrepo' }));
    expect(arrivalMock).toHaveBeenLastCalledWith('b-laura', null);
    await waitFor(() => expect(footer()).toContain('0 de 5 llegaron'));
  });

  it('si la base rechaza el cambio vuelve al valor anterior y dice el motivo en español', async () => {
    arrivalMock.mockRejectedValue(new Error('CHECKIN_FUERA_DE_FECHA'));
    await mount();
    fireEvent.click(plus('Camilo Aristizábal Mejía'));
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toBe('El check-in solo se puede registrar desde el día de la salida hasta 2 días después.');
    expect(footer()).toBe('5 viajeros confirmados · 1 de 5 llegaron · 2 por pagar');
    expect(text(screen.getByRole('group', { name: 'Llegadas de Camilo Aristizábal Mejía' }))).toContain('Llegaron 0 de 3');
    expect(rowOf('DIV-C13A40').contains(alert)).toBe(true);
  });

  it('un nuevo intento borra el aviso del anterior', async () => {
    arrivalMock.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue();
    await mount();
    fireEvent.click(plus('Camilo Aristizábal Mejía'));
    await screen.findByRole('alert');
    fireEvent.click(plus('Camilo Aristizábal Mejía'));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(footer()).toContain('2 de 5 llegaron');
  });

  it('una sola petición a la vez por reserva: un segundo clic mientras guarda se ignora, pero otra reserva sí se puede', async () => {
    arrivalMock.mockReturnValue(new Promise(() => {}));
    await mount();
    fireEvent.click(plus('Camilo Aristizábal Mejía'));
    fireEvent.click(plus('Camilo Aristizábal Mejía'));
    expect(arrivalMock).toHaveBeenCalledTimes(1);
    expect(plus('Camilo Aristizábal Mejía').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(plus('Laura Vélez Restrepo'));
    expect(arrivalMock).toHaveBeenCalledTimes(2);
    expect(arrivalMock).toHaveBeenLastCalledWith('b-laura', 2);
  });

  it('antes del día de la salida está deshabilitado y dice por qué; el pie no cuenta llegadas', async () => {
    await mount(sheet({ date: '2026-10-30' }));
    expect(screen.getByText('El check-in se abre el día de la salida.')).toBeTruthy();
    for (const button of screen.getAllByRole('button', { name: /^(Llegó una persona más|Quitar una llegada|No se presentó|Sin registrar)/ })) {
      expect(button.getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(button);
    }
    expect(arrivalMock).not.toHaveBeenCalled();
    expect(footer()).toBe('5 viajeros confirmados · 2 por pagar');
  });

  it('pasados 2 días de la salida también está deshabilitado y lo dice, conservando lo registrado', async () => {
    await mount(sheet({ date: '2026-10-22' }));
    expect(screen.getByText('El check-in se cerró: solo se puede registrar hasta 2 días después de la salida.')).toBeTruthy();
    expect(plus('Camilo Aristizábal Mejía').getAttribute('aria-disabled')).toBe('true');
    expect(footer()).toContain('1 de 5 llegaron');
  });

  it('con la ventana abierta no muestra ningún motivo', async () => {
    await mount();
    expect(screen.queryByText(/El check-in se abre/)).toBeNull();
    expect(screen.queryByText(/El check-in se cerró/)).toBeNull();
  });

  it('el contador de llegadas se anuncia al lector de pantalla', async () => {
    await mount();
    const value = within(screen.getByRole('group', { name: 'Llegadas de Laura Vélez Restrepo' })).getByText('Llegaron 1 de 2');
    expect(value.getAttribute('aria-live')).toBe('polite');
  });
});

describe('Página de la salida · imprimir y descargar', () => {
  it('«Imprimir lista» abre la impresión del navegador', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    await mount();
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir lista' }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('«Descargar» abre un menú con PDF y CSV, que se cierra con Escape y devuelve el foco al botón', async () => {
    await mount();
    const button = screen.getByRole('button', { name: 'Descargar' });
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const items = screen.getAllByRole('menuitem');
    expect(items.map((i) => text(i))).toEqual([expect.stringMatching(/^PDF/), expect.stringMatching(/^CSV/)]);
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(items[1], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });

  it('«PDF» es la misma impresión y dice que se elija «Guardar como PDF»', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    await mount();
    fireEvent.click(screen.getByRole('button', { name: 'Descargar' }));
    const pdf = screen.getByRole('menuitem', { name: /^PDF/ });
    expect(text(pdf)).toContain('Elige "Guardar como PDF"');
    fireEvent.click(pdf);
    expect(print).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('«CSV» descarga un archivo con la lista: BOM, «;» y el nombre lista-viajeros-<plan>-<fecha>.csv', async () => {
    const createObjectURL = vi.fn(() => 'blob:csv');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const clicked: { download: string; href: string; attached: boolean }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ download: this.download, href: this.href, attached: document.body.contains(this) });
    });
    await mount();
    // Con el reloj de los timeouts en la mano: soltar la URL tiene que ser diferido, no en el mismo clic.
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout'] });
    vi.setSystemTime(TODAY_BOGOTA);
    fireEvent.click(screen.getByRole('button', { name: 'Descargar' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^CSV/ }));

    expect(clicked).toEqual([{ download: 'lista-viajeros-comuna-13-cable-tour-2026-10-25.csv', href: 'blob:csv', attached: true }]);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    expect(document.querySelector('a[download]')).toBeNull(); // el enlace temporal ya salió del documento
    act(() => void vi.advanceTimersByTime(0));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:csv');
    const blob = (createObjectURL.mock.calls[0] as unknown as [Blob])[0];
    expect(blob.type).toMatch(/^text\/csv/);
    const bytes = await new Promise<Uint8Array>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.readAsArrayBuffer(blob);
    });
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
    expect(csv.split('\r\n')[0]).toBe(
      '\uFEFFReserva;Estado;Rol;Nombre;Documento;Fecha de nacimiento;Edad a la salida;Menor de edad;Celular;Celular de emergencia;Correo;Personas de la reserva;Llegaron',
    );
    expect(csv).toContain('DIV-C13A27;Confirmada;Comprador;Laura Vélez Restrepo;CC 1.037.654.321;');
    expect(csv).toContain('DIV-C13A35;Pendiente de pago;Comprador;Valentina R.;');
  });

  it('el menú avisa que solo van las reservas pagadas y que lleva datos personales', async () => {
    await mount();
    fireEvent.click(screen.getByRole('button', { name: 'Descargar' }));
    expect(screen.getByText(/Solo reservas pagadas\. Lleva datos personales/)).toBeTruthy();
  });
});

describe('Página de la salida · hoja impresa', () => {
  it('lleva un encabezado propio con la agencia, el RNT, el plan, la fecha, el punto de encuentro y cuándo se generó', async () => {
    await mount();
    const header = screen.getByTestId('print-header');
    const words = text(header);
    expect(words).toContain('Aventuras Antioquia');
    expect(words).toContain('RNT 123456');
    expect(words).toContain('Comuna 13 + cable tour');
    expect(words).toContain('Domingo, 25 de octubre de 2026');
    expect(words).toContain('Punto de encuentro: Estación San Javier, salida 2 (Metro línea J)');
    expect(words).toContain('Generada el 25 de octubre de 2026, 12:00 p. m.');
  });

  it('el encabezado y los controles interactivos se ocultan al imprimir', async () => {
    await mount();
    expect(screen.getByTestId('print-header').className).toContain('print:block');
    expect(screen.getByRole('navigation', { name: 'Ruta de navegación' }).className).toContain('print:hidden');
    expect(screen.getByRole('button', { name: 'Imprimir lista' }).closest('.print\\:hidden')).toBeTruthy();
  });

  it('al imprimir la tabla cambia «Llegada» por las columnas vacías «Llegó» y «Firma», y vuelve después', async () => {
    await mount();
    act(() => void window.dispatchEvent(new Event('beforeprint')));
    expect(table().getAllByRole('columnheader').map((c) => text(c)).slice(-2)).toEqual(['Llegó', 'Firma']);
    expect(table().queryByRole('columnheader', { name: 'Llegada' })).toBeNull();
    expect(text(rowOf('DIV-C13A27').lastElementChild)).toBe('');
    expect(within(rowOf('DIV-C13A27')).queryByRole('button')).toBeNull();
    act(() => void window.dispatchEvent(new Event('afterprint')));
    expect(table().getAllByRole('columnheader').map((c) => text(c)).at(-1)).toBe('Llegada');
  });
});

/** Una promesa que se resuelve a mano: para dejar una petición «en vuelo» mientras pasa otra cosa. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
}

describe('Página de la salida · recarga en silencio y check-in', () => {
  const group = (name: string) => text(screen.getByRole('group', { name: `Llegadas de ${name}` }));
  const CAMILO = 'Camilo Aristizábal Mejía';

  /** Abre una recarga (como al volver a la ventana) que se queda esperando; devuelve cómo resolverla. */
  function startRefresh() {
    const refresh = deferred<DepartureSheet | null>();
    sheetMock.mockReturnValueOnce(refresh.promise);
    act(() => void refreshAll());
    return (data: DepartureSheet | null) => act(async () => refresh.resolve(data));
  }
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  it('una recarga que llega mientras se guarda no vuelve a poner el valor viejo, ni mientras guarda ni después', async () => {
    const save = deferred<void>();
    arrivalMock.mockReturnValue(save.promise);
    await mount();
    const resolveRefresh = startRefresh();
    click(`Llegó una persona más de ${CAMILO}`);
    await resolveRefresh(sheet()); // la base todavía devolvía Camilo sin registrar
    expect(group(CAMILO)).toContain('Llegaron 1 de 3');
    await act(async () => save.resolve());
    expect(group(CAMILO)).toContain('Llegaron 1 de 3');
    expect(footer()).toBe('5 viajeros confirmados · 2 de 5 llegaron · 2 por pagar');
  });

  it('una recarga abierta antes de guardar y resuelta después de guardar tampoco pisa lo guardado', async () => {
    arrivalMock.mockResolvedValue();
    await mount();
    const resolveRefresh = startRefresh();
    click(`Llegó una persona más de ${CAMILO}`);
    await waitFor(() => expect(screen.getByRole('button', { name: `Llegó una persona más de ${CAMILO}` }).getAttribute('aria-disabled')).toBe('false'));
    await resolveRefresh(sheet());
    expect(group(CAMILO)).toContain('Llegaron 1 de 3');
  });

  it('la recarga sí trae lo que cambió en las demás reservas aunque una esté guardando', async () => {
    arrivalMock.mockReturnValue(new Promise(() => {}));
    await mount();
    const resolveRefresh = startRefresh();
    click(`Llegó una persona más de ${CAMILO}`);
    await resolveRefresh(sheet({ bookings: [{ ...laura, arrived: 2 }, camilo, valentina] }));
    expect(group('Laura Vélez Restrepo')).toContain('Llegaron 2 de 2');
    expect(group(CAMILO)).toContain('Llegaron 1 de 3');
  });

  it('si el guardado falla después de que la recarga trajo otro valor, no vuelve al valor de antes del clic', async () => {
    const save = deferred<void>();
    arrivalMock.mockReturnValue(save.promise);
    await mount();
    const resolveRefresh = startRefresh();
    click(`Llegó una persona más de ${CAMILO}`);
    await resolveRefresh(sheet({ bookings: [laura, { ...camilo, arrived: 2 }, valentina] })); // otro dispositivo registró 2
    await act(async () => save.reject(new Error('Failed to fetch')));
    expect(group(CAMILO)).toContain('Llegaron 2 de 3');
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});

describe('Página de la salida · el reloj sigue corriendo', () => {
  /** Deja que las promesas de la carga se resuelvan sin usar `waitFor` (que con los timers falsos no avanza). */
  const flush = () => act(async () => void (await Promise.resolve()));

  it('una página abierta al cruzar la medianoche de Bogotá pasa de «Falta 1 día» a «Hoy» y abre el check-in', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-10-26T04:59:30Z')); // 23:59:30 del 25-oct en Bogotá
    sheetMock.mockResolvedValue(sheet({ date: '2026-10-26' }));
    render(<DeparturePage planDateId="f-1" />);
    await flush();
    await flush();
    expect(screen.getByText('Falta 1 día')).toBeTruthy();
    expect(screen.getByText('El check-in se abre el día de la salida.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Llegó una persona más de Camilo Aristizábal Mejía' }).getAttribute('aria-disabled')).toBe('true');

    act(() => void vi.advanceTimersByTime(60_000)); // 00:00:30 del 26
    expect(screen.getByText('Hoy')).toBeTruthy();
    expect(screen.queryByText('El check-in se abre el día de la salida.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Llegó una persona más de Camilo Aristizábal Mejía' }).getAttribute('aria-disabled')).toBe('false');
  });
});
