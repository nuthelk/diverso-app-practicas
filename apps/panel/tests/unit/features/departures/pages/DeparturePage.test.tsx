import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { DepartureSheet } from '@/features/departures/model/departure';
import { departureBooking, departureSheet as sheetFixture, expiredDataDepartureBooking, pendingDepartureBooking, text, TODAY_BOGOTA, traveler } from '@tests/fixtures';

vi.mock('@/features/departures/api/departures.api', () => ({
  departureSheet: vi.fn(),
  recordAttendance: vi.fn(),
  recordAllArrived: vi.fn(),
}));
// «Cancelar salida» tiene sus propias pruebas: aquí solo importa que se abra con el plan y la fecha, y que al cancelar se recargue.
vi.mock('@/features/plans/components/CancelDepartureDialog', () => ({
  default: ({ plan, planDate, onClose, onCancelled }: { plan: { titulo: string }; planDate: { id: string }; onClose: () => void; onCancelled: () => void }) => (
    <div role="alertdialog" aria-label={`Cancelar ${plan.titulo} (${planDate.id})`}>
      <button type="button" onClick={onClose}>
        Volver
      </button>
      <button type="button" onClick={onCancelled}>
        Confirmar cancelación
      </button>
    </div>
  ),
}));

import { departureSheet, recordAllArrived, recordAttendance } from '@/features/departures/api/departures.api';
import DeparturePage from '@/features/departures/pages/DeparturePage';
import { refreshAll } from '@/shared/lib/useLiveRefresh';

const sheetMock = vi.mocked(departureSheet);
const attendanceMock = vi.mocked(recordAttendance);
const allArrivedMock = vi.mocked(recordAllArrived);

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
/** Laura ya llegó (6:48 a. m.) y Sebastián, su acompañante, está sin registrar. */
const laura = departureBooking({ bookingId: 'b-laura', code: 'DIV-C13A27', pax: 2, attendance: [true], companions: [sebastian] });
/** La misma reserva con los dos ya llegados. */
const lauraComplete = departureBooking({ bookingId: 'b-laura', code: 'DIV-C13A27', pax: 2, attendance: [true, true], companions: [sebastian] });
/** Camilo compró 3 cupos y no registró a sus 2 acompañantes (reserva vieja): nadie de la reserva está registrado. */
const camiloParts = {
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
};
const camilo = departureBooking(camiloParts);
const valentina = pendingDepartureBooking({ bookingId: 'b-valentina', code: 'DIV-C13A35', pax: 2 });

/** La salida de hoy con las reservas de Laura, Camilo y Valentina, salvo que el test traiga otras. */
const sheet = (partial: { date?: string; bookings?: DepartureSheet['bookings'] } = {}) =>
  sheetFixture({ bookings: [laura, camilo, valentina], ...partial });

async function mount(data: DepartureSheet | null = sheet()) {
  sheetMock.mockResolvedValue(data);
  const view = render(<DeparturePage planDateId="f-1" />);
  await waitFor(() => expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull());
  return view;
}

const LAURA = 'Laura Vélez Restrepo';
const SEBASTIAN = 'Sebastián Vélez Ríos';
const CAMILO = 'Camilo Aristizábal Mejía';
const CAMILO_1 = 'Acompañante 1 de Camilo Aristizábal Mejía';
const CAMILO_2 = 'Acompañante 2 de Camilo Aristizábal Mejía';

const table = () => within(screen.getByRole('table', { name: /^Viajeros de la salida/ }));
const mark = (name: string) => screen.getByRole('button', { name: `Marcar la llegada de ${name}` });
const undo = (name: string) => screen.getByRole('button', { name: `Deshacer el registro de ${name}` });
const noShow = (name: string) => screen.getByRole('button', { name: `No se presentó: ${name}` });
const markAll = (name: string) => screen.getByRole('button', { name: `Marcar todos los viajeros de la reserva de ${name}` });
/** El texto del control de llegada de una persona. */
const group = (name: string) => text(screen.getByRole('group', { name: `Llegada de ${name}` })).replace(/[\u00a0\u202f]/g, ' ');
const rowOf = (code: string) => table().getAllByRole('row').find((r) => text(r).includes(code))!;
const footer = () => text(screen.getByTestId('departure-totals'));
/** La pantalla de la página: la planilla de impresión también está en el documento (oculta con CSS), así que se busca dentro de ella. */
const onScreen = () => within(screen.getByRole('button', { name: 'Imprimir manifiesto' }).closest('.print\\:hidden') as HTMLElement);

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
  it('muestra volver al plan, «Salida», la fecha y la hora grandes, el punto de encuentro y los cupos', async () => {
    await mount();
    const back = screen.getByRole('link', { name: 'Comuna 13 + cable tour' });
    expect(back.getAttribute('href')).toBe('#/planes/p-1');
    const title = screen.getByRole('heading', { level: 1 });
    expect(text(title)).toBe('Domingo 25 de octubre · 9:00 a. m.');
    expect(text(title.parentElement!.parentElement!)).toContain('Salida'); // el sobretítulo, sobre el título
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
    expect(onScreen().getByRole('heading', { level: 2, name: 'Lista de viajeros' })).toBeTruthy();
    expect(onScreen().getByText(/solo de reservas pagadas\. Las pendientes de pago muestran solo el nombre corto/)).toBeTruthy();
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

  it('el acompañante es una subfila justo debajo de quien compra, con su documento, edad, contacto y su propio check-in', async () => {
    await mount();
    const sub = rowOf('DIV-C13A27').nextElementSibling as HTMLElement;
    const item = text(sub);
    expect(item).toContain('Sebastián Vélez Ríos');
    expect(item).toContain('Acompañante de Laura Vélez Restrepo');
    expect(item).toContain('CC 1.020.304.050');
    expect(item).toContain('32 años');
    expect(item).toContain('3201112233');
    expect(item).not.toContain('Llega con');
    expect(within(sub).getByRole('group', { name: `Llegada de ${SEBASTIAN}` })).toBeTruthy();
    expect(within(sub).getByRole('button', { name: `Marcar la llegada de ${SEBASTIAN}` })).toBeTruthy();
  });

  it('una reserva con dos acompañantes los lista en orden y avisa después de ellos si aún falta alguno', async () => {
    const second = traveler({ fullName: 'Tomás Vélez Ríos', documentNumber: '1025778412', birthDate: '2016-02-01', phone: null });
    await mount(sheet({ bookings: [departureBooking({ bookingId: 'b-3', code: 'DIV-B3', pax: 4, companions: [sebastian, second] })] }));
    const rows = table().getAllByRole('row');
    expect(text(rows[1])).toContain('DIV-B3');
    expect(text(rows[2])).toContain('Sebastián Vélez Ríos');
    expect(text(rows[3])).toContain('Tomás Vélez Ríos');
    expect(text(rows[3])).toContain('Menor de edad');
    expect(text(rows[4])).toContain('Acompañante 3');
    expect(text(rows[4])).toContain('Sin datos');
    expect(text(rows[5])).toBe('Faltan los datos de 1 acompañante');
  });

  it('la edad es la del día de la salida y a quien aún no cumple 18 se le marca «Menor de edad»', async () => {
    const child = traveler({ fullName: 'Mateo Vélez', documentType: 'rc', documentNumber: '1100', birthDate: '2008-10-26' });
    await mount(sheet({ bookings: [departureBooking({ bookingId: 'b-1', companions: [child] })] }));
    const item = text(rowOf('DIV-b-1').nextElementSibling);
    expect(item).toContain('17 años');
    expect(item).toContain('Menor de edad');
    expect(item).toContain('Registro civil 1100');
    expect(text(rowOf('DIV-b-1'))).not.toContain('Menor de edad');
  });

  it('una reserva vieja sin sus acompañantes muestra una fila por cada cupo sin datos, con su check-in, y dice cuántos faltan', async () => {
    await mount();
    const first = rowOf('DIV-C13A40').nextElementSibling as HTMLElement;
    const second = first.nextElementSibling as HTMLElement;
    expect(text(first)).toContain('Acompañante 1');
    expect(text(first)).toContain('Sin datos · Acompañante de Camilo Aristizábal Mejía');
    expect(text(first)).not.toContain('CC ');
    expect(within(first).getByRole('group', { name: `Llegada de ${CAMILO_1}` })).toBeTruthy();
    expect(text(second)).toContain('Acompañante 2');
    expect(within(second).getByRole('button', { name: `Marcar la llegada de ${CAMILO_2}` })).toBeTruthy();
    expect(text(second.nextElementSibling)).toBe('Faltan los datos de 2 acompañantes');
    expect(text(rowOf('DIV-C13A27').nextElementSibling)).not.toContain('Faltan los datos');
    expect(text(rowOf('DIV-C13A27').nextElementSibling!.nextElementSibling)).not.toContain('Faltan los datos');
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
    expect(screen.getByRole('group', { name: 'Llegada de Viajero' })).toBeTruthy();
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
    expect(onScreen().getByText('Todavía nadie reserva esta salida.')).toBeTruthy();
  });

  it('el pie dice los viajeros confirmados, cuántos llegaron y cuántos faltan por pagar', async () => {
    await mount();
    expect(footer()).toBe('5 viajeros confirmados · 1 de 5 llegaron · 2 por pagar');
  });

  it('lleva la nota de la Ley 1581 junto a los datos', async () => {
    await mount();
    expect(onScreen().getByText('Datos compartidos para operar el viaje y el seguro (Ley 1581).')).toBeTruthy();
  });
});

describe('Página de la salida · check-in por persona', () => {
  it('cada persona pagada tiene su propio control: quien compra, su acompañante y los cupos sin datos', async () => {
    await mount();
    for (const name of [LAURA, SEBASTIAN, CAMILO, CAMILO_1, CAMILO_2]) expect(screen.getByRole('group', { name: `Llegada de ${name}` })).toBeTruthy();
    expect(screen.getAllByRole('group', { name: /^Llegada de / })).toHaveLength(5); // la pendiente de pago no tiene
  });

  it('sin registrar ofrece «Marcar llegada» y «No se presentó»; quien llegó dice «Llegó» con la hora de Bogotá y ofrece «Deshacer»', async () => {
    await mount();
    expect(mark(SEBASTIAN).textContent).toBe('Marcar llegada');
    expect(noShow(SEBASTIAN).textContent).toBe('No se presentó');
    expect(noShow(SEBASTIAN).getAttribute('aria-pressed')).toBe('false');
    expect(group(SEBASTIAN)).not.toContain('Llegó');
    expect(group(LAURA)).toContain('Llegó 6:48 a. m.');
    expect(undo(LAURA).textContent).toBe('Deshacer');
    expect(screen.queryByRole('button', { name: `Marcar la llegada de ${LAURA}` })).toBeNull();
    expect(screen.queryByRole('button', { name: `No se presentó: ${LAURA}` })).toBeNull();
  });

  it('marcar a un acompañante guarda solo su cupo, se ve al instante con la hora y el pie suma la llegada', async () => {
    let finish: () => void = () => {};
    attendanceMock.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await mount();
    fireEvent.click(mark(SEBASTIAN));
    expect(attendanceMock).toHaveBeenCalledWith('b-laura', 1, true);
    // Antes de que responda la base ya se ve el cambio: Laura (que ya estaba) y Sebastián.
    expect(footer()).toBe('5 viajeros confirmados · 2 de 5 llegaron · 2 por pagar');
    expect(group(SEBASTIAN)).toContain('Llegó 12:00 p. m.');
    expect(group(LAURA)).toContain('Llegó 6:48 a. m.'); // la hora de Laura no se mueve
    await act(async () => finish());
    expect(footer()).toBe('5 viajeros confirmados · 2 de 5 llegaron · 2 por pagar');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(allArrivedMock).not.toHaveBeenCalled();
  });

  it('un acompañante se puede marcar aunque quien compró no haya llegado, y un cupo sin datos también', async () => {
    attendanceMock.mockResolvedValue();
    await mount();
    fireEvent.click(mark(CAMILO_2));
    expect(attendanceMock).toHaveBeenCalledWith('b-camilo', 2, true);
    await waitFor(() => expect(undo(CAMILO_2).getAttribute('aria-disabled')).toBe('false'));
    expect(group(CAMILO_2)).toContain('Llegó');
    expect(mark(CAMILO)).toBeTruthy(); // Camilo sigue sin registrar
    expect(mark(CAMILO_1)).toBeTruthy();
    expect(footer()).toBe('5 viajeros confirmados · 2 de 5 llegaron · 2 por pagar');
  });

  it('el botón principal conserva el foco al cambiar de «Marcar llegada» a «Deshacer»', async () => {
    attendanceMock.mockResolvedValue();
    await mount();
    mark(SEBASTIAN).focus();
    fireEvent.click(mark(SEBASTIAN));
    expect(document.activeElement).toBe(undo(SEBASTIAN));
  });

  it('«Deshacer» guarda null en ese cupo y la persona vuelve a «sin registrar»', async () => {
    attendanceMock.mockResolvedValue();
    await mount();
    fireEvent.click(undo(LAURA));
    expect(attendanceMock).toHaveBeenCalledWith('b-laura', 0, null);
    await waitFor(() => expect(footer()).toContain('0 de 5 llegaron'));
    expect(mark(LAURA)).toBeTruthy();
    expect(group(LAURA)).not.toContain('Llegó');
  });

  it('«No se presentó» guarda false y queda marcado sin sumar llegadas; «Deshacer» o pulsarlo de nuevo lo borra', async () => {
    attendanceMock.mockResolvedValue();
    await mount();
    fireEvent.click(noShow(CAMILO));
    expect(attendanceMock).toHaveBeenLastCalledWith('b-camilo', 0, false);
    await waitFor(() => expect(noShow(CAMILO).getAttribute('aria-disabled')).toBe('false'));
    expect(noShow(CAMILO).getAttribute('aria-pressed')).toBe('true');
    expect(footer()).toBe('5 viajeros confirmados · 1 de 5 llegaron · 2 por pagar');
    fireEvent.click(undo(CAMILO));
    expect(attendanceMock).toHaveBeenLastCalledWith('b-camilo', 0, null);
    await waitFor(() => expect(mark(CAMILO).getAttribute('aria-disabled')).toBe('false'));
    expect(noShow(CAMILO).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(noShow(CAMILO));
    await waitFor(() => expect(noShow(CAMILO).getAttribute('aria-disabled')).toBe('false'));
    fireEvent.click(noShow(CAMILO)); // ya marcado: pulsarlo de nuevo lo quita
    expect(attendanceMock).toHaveBeenLastCalledWith('b-camilo', 0, null);
  });

  it('si la base rechaza el cambio la persona vuelve a como estaba y dice el motivo en español, en su fila', async () => {
    attendanceMock.mockRejectedValue(new Error('CHECKIN_FUERA_DE_FECHA'));
    await mount();
    fireEvent.click(mark(SEBASTIAN));
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toBe('El check-in solo se puede registrar desde el día de la salida hasta 2 días después.');
    expect(footer()).toBe('5 viajeros confirmados · 1 de 5 llegaron · 2 por pagar');
    expect(mark(SEBASTIAN)).toBeTruthy();
    expect(rowOf('DIV-C13A27').nextElementSibling!.contains(alert)).toBe(true);
  });

  it('un nuevo intento borra el aviso del anterior', async () => {
    attendanceMock.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue();
    await mount();
    fireEvent.click(mark(SEBASTIAN));
    await screen.findByRole('alert');
    fireEvent.click(mark(SEBASTIAN));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(footer()).toContain('2 de 5 llegaron');
  });

  it('una sola petición a la vez por persona: un segundo clic mientras guarda se ignora, pero otra persona de la misma reserva sí se puede', async () => {
    attendanceMock.mockReturnValue(new Promise(() => {}));
    await mount();
    fireEvent.click(mark(SEBASTIAN));
    fireEvent.click(undo(SEBASTIAN)); // el mismo botón, ya como «Deshacer», mientras la primera sigue guardando
    expect(attendanceMock).toHaveBeenCalledTimes(1);
    expect(undo(SEBASTIAN).getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(undo(LAURA));
    expect(attendanceMock).toHaveBeenCalledTimes(2);
    expect(attendanceMock).toHaveBeenLastCalledWith('b-laura', 0, null);
    expect(footer()).toContain('1 de 5 llegaron'); // Sebastián sí, Laura ya no
  });

  it('antes del día de la salida todo está deshabilitado y dice por qué; el pie no cuenta llegadas', async () => {
    await mount(sheet({ date: '2026-10-30' }));
    const notice = screen.getByText('El check-in se abre el día de la salida.');
    const buttons = screen.getAllByRole('button', { name: /^(Marcar la llegada|Deshacer el registro|No se presentó|Marcar todos)/ });
    expect(buttons).toHaveLength(11); // 5 personas (principal y, las 4 sin registrar, «No se presentó») y 2 «Marcar todos»
    for (const button of buttons) {
      expect(button.getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(button);
    }
    expect(screen.getByRole('group', { name: `Llegada de ${SEBASTIAN}` }).getAttribute('aria-describedby')).toBe(notice.id);
    expect(attendanceMock).not.toHaveBeenCalled();
    expect(allArrivedMock).not.toHaveBeenCalled();
    expect(footer()).toBe('5 viajeros confirmados · 2 por pagar');
  });

  it('pasados 2 días de la salida también está deshabilitado y lo dice, conservando lo registrado', async () => {
    await mount(sheet({ date: '2026-10-22' }));
    expect(screen.getByText('El check-in se cerró: solo se puede registrar hasta 2 días después de la salida.')).toBeTruthy();
    expect(mark(CAMILO).getAttribute('aria-disabled')).toBe('true');
    expect(group(LAURA)).toContain('Llegó');
    expect(footer()).toContain('1 de 5 llegaron');
  });

  it('con la ventana abierta no muestra ningún motivo y los controles están habilitados', async () => {
    await mount();
    expect(screen.queryByText(/El check-in se abre/)).toBeNull();
    expect(screen.queryByText(/El check-in se cerró/)).toBeNull();
    expect(mark(SEBASTIAN).getAttribute('aria-disabled')).toBe('false');
    expect(screen.getByRole('group', { name: `Llegada de ${SEBASTIAN}` }).getAttribute('aria-describedby')).toBeNull();
  });

  it('la llegada de cada persona se anuncia al lector de pantalla', async () => {
    await mount();
    const value = within(screen.getByRole('group', { name: `Llegada de ${LAURA}` })).getByText(/^Llegó/);
    expect(value.getAttribute('aria-live')).toBe('polite');
  });
});

describe('Página de la salida · «Marcar todos»', () => {
  it('marca a todas las personas de la reserva con una sola llamada y se ve al instante', async () => {
    let finish: () => void = () => {};
    allArrivedMock.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await mount();
    expect(markAll(CAMILO).textContent).toBe('Marcar todos');
    fireEvent.click(markAll(CAMILO));
    expect(allArrivedMock).toHaveBeenCalledWith('b-camilo', 3);
    expect(attendanceMock).not.toHaveBeenCalled();
    expect(footer()).toBe('5 viajeros confirmados · 4 de 5 llegaron · 2 por pagar');
    for (const name of [CAMILO, CAMILO_1, CAMILO_2]) expect(group(name)).toContain('Llegó 12:00 p. m.');
    // Mientras guarda, nadie de esa reserva se puede cambiar; las demás reservas sí.
    expect(undo(CAMILO_1).getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(undo(CAMILO_1));
    expect(attendanceMock).not.toHaveBeenCalled();
    expect(mark(SEBASTIAN).getAttribute('aria-disabled')).toBe('false');
    await act(async () => finish());
    expect(undo(CAMILO_1).getAttribute('aria-disabled')).toBe('false');
    expect(screen.queryByRole('button', { name: `Marcar todos los viajeros de la reserva de ${CAMILO}` })).toBeNull(); // ya no falta nadie
  });

  it('completa a quienes faltan sin mover la hora de quien ya había llegado', async () => {
    allArrivedMock.mockResolvedValue();
    await mount();
    fireEvent.click(markAll(LAURA));
    expect(allArrivedMock).toHaveBeenCalledWith('b-laura', 2);
    expect(group(LAURA)).toContain('Llegó 6:48 a. m.');
    expect(group(SEBASTIAN)).toContain('Llegó 12:00 p. m.');
  });

  it('no se ofrece en una reserva de una persona, con todos ya registrados ni si alguien quedó como «No se presentó»', async () => {
    const solo = departureBooking({ bookingId: 'b-solo', code: 'DIV-SOLO', pax: 1, companions: [] });
    const absent = departureBooking({ bookingId: 'b-aus', code: 'DIV-AUS', pax: 2, attendance: [null, false], companions: [sebastian] });
    await mount(sheet({ bookings: [solo, lauraComplete, absent, valentina] }));
    expect(screen.queryByRole('button', { name: /^Marcar todos/ })).toBeNull();
  });

  it('si la base lo rechaza todos vuelven a como estaban y dice el motivo en la fila de quien compra', async () => {
    allArrivedMock.mockRejectedValue(new Error('CHECKIN_NO_PERMITIDO'));
    await mount();
    fireEvent.click(markAll(LAURA));
    const alert = await screen.findByRole('alert');
    expect(text(alert)).toBe('Solo se puede registrar la llegada de reservas pagadas (confirmadas o completadas).');
    expect(rowOf('DIV-C13A27').contains(alert)).toBe(true);
    expect(group(LAURA)).toContain('Llegó 6:48 a. m.');
    expect(mark(SEBASTIAN)).toBeTruthy();
    expect(footer()).toBe('5 viajeros confirmados · 1 de 5 llegaron · 2 por pagar');
  });

  it('no arranca mientras se guarda la llegada de alguien de esa reserva', async () => {
    attendanceMock.mockReturnValue(new Promise(() => {}));
    await mount();
    fireEvent.click(mark(CAMILO_2));
    expect(markAll(CAMILO).getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(markAll(CAMILO));
    expect(allArrivedMock).not.toHaveBeenCalled();
  });
});

describe('Página de la salida · imprimir y descargar', () => {
  it('«Imprimir manifiesto» abre la impresión del navegador', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    await mount();
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir manifiesto' }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('«Descargar PDF» es la misma impresión y dice que se elija «Guardar como PDF»', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    await mount();
    const pdf = screen.getByRole('button', { name: 'Descargar PDF' });
    expect(pdf.getAttribute('title')).toContain('Guardar como PDF');
    fireEvent.click(pdf);
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('«Descargar CSV» baja un archivo con la lista: BOM, «;» y el nombre lista-viajeros-<plan>-<fecha>.csv', async () => {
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
    fireEvent.click(screen.getByRole('button', { name: 'Descargar CSV' }));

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
      '\uFEFFReserva;Estado;Rol;Nombre;Documento;Fecha de nacimiento;Edad a la salida;Menor de edad;Celular;Celular de emergencia;Correo;Personas de la reserva;Llegó',
    );
    expect(csv).toContain('DIV-C13A27;Confirmada;Comprador;Laura Vélez Restrepo;CC 1.037.654.321;');
    expect(csv).toContain('DIV-C13A35;Pendiente de pago;Comprador;Valentina R.;');
  });

  it('el CSV avisa que solo van las reservas pagadas y que lleva datos personales', async () => {
    await mount();
    expect(screen.getByRole('button', { name: 'Descargar CSV' }).getAttribute('title')).toMatch(/^Solo reservas pagadas\. Lleva datos personales/);
  });
});

describe('Página de la salida · cancelar', () => {
  it('«Cancelar salida» abre el diálogo de cancelación con el plan y la fecha, y «Volver» lo cierra sin recargar', async () => {
    await mount(sheet({ date: '2026-10-30' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar salida' }));
    expect(screen.getByRole('alertdialog', { name: 'Cancelar Comuna 13 + cable tour (f-1)' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(sheetMock).toHaveBeenCalledTimes(1);
  });

  it('al cancelar se cierra el diálogo y la salida se recarga sin volver a los marcadores', async () => {
    await mount(sheet({ date: '2026-10-30' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar salida' }));
    const open = sheet({ date: '2026-10-30' });
    sheetMock.mockResolvedValue({ ...open, date: { ...open.date, cancelada_at: '2026-10-25T17:00:00Z', motivo_cancelacion: 'Río crecido' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar cancelación' }));
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(sheetMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
    expect(screen.getByText('Cancelada')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancelar salida' })).toBeNull(); // ya cancelada
  });

  it('no se ofrece en una salida que ya salió, una cancelada ni una sin reservas', async () => {
    await mount(sheet({ date: '2026-10-20' }));
    expect(screen.queryByRole('button', { name: 'Cancelar salida' })).toBeNull();
    cleanup();
    const open = sheet({ date: '2026-10-30' });
    await mount({ ...open, date: { ...open.date, cancelada_at: '2026-10-20T15:00:00Z' } });
    expect(screen.queryByRole('button', { name: 'Cancelar salida' })).toBeNull();
    cleanup();
    const empty = sheet({ date: '2026-10-30', bookings: [] });
    await mount({ ...empty, date: { ...empty.date, cupo_disponible: empty.date.cupo_total } });
    expect(screen.queryByRole('button', { name: 'Cancelar salida' })).toBeNull();
  });
});

describe('Página de la salida · cifras', () => {
  const strip = () => text(screen.getByText('Viajeros', { selector: 'dt' }).closest('dl')).replace(/\s/g, ' ');

  it('muestra viajeros pagados, cuántos llegaron, cupos libres y lo recaudado', async () => {
    await mount({ ...sheet(), collected: 1_485_000 });
    const t = strip();
    expect(t).toContain('Viajeros 5 en 2 reservas pagadas · 2 por pagar');
    expect(t).toContain('Llegaron 1 de 5 20 % del grupo');
    expect(t).toContain('Cupos libres 4 de 13 cupos');
    expect(t).toMatch(/Recaudado \$ ?1\.485\.000 de 5 viajeros pagados/);
  });

  it('antes del día de la salida no hay llegadas que contar y lo dice', async () => {
    await mount(sheet({ date: '2026-10-30' }));
    expect(strip()).toContain('Llegaron — Se abre el día de la salida');
  });

  it('sin lo recaudado (no se pudo leer) la cifra queda en «—» y lo dice, sin romper la página', async () => {
    await mount(sheet());
    expect(strip()).toContain('Recaudado — No pudimos leerlo');
    expect(screen.getByRole('table', { name: /^Viajeros de la salida/ })).toBeTruthy();
  });
});

describe('Página de la salida · buscar y filtrar', () => {
  const search = (query: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar viajero' }), { target: { value: query } });
  const filter = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  const codes = () =>
    table()
      .getAllByRole('row')
      .map((r) => /DIV-[A-Z0-9]+$/.exec(text(r.querySelector('td')))?.[0])
      .filter((code): code is string => !!code);

  it('el filtro «Todos / Llegaron / Faltan» dice cuántas personas hay en cada uno', async () => {
    await mount();
    const group = within(screen.getByRole('group', { name: 'Qué viajeros ver' }));
    expect(group.getAllByRole('button').map((b) => text(b))).toEqual(['Todos 7', 'Llegaron 1', 'Faltan 4']);
    expect(group.getByRole('button', { name: /^Todos/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('«Llegaron» deja las reservas con gente llegada y «Faltan» las pagadas a las que aún les falta', async () => {
    await mount();
    filter(/^Llegaron/);
    expect(codes()).toEqual(['DIV-C13A27']);
    filter(/^Faltan/);
    expect(codes()).toEqual(['DIV-C13A27', 'DIV-C13A40']); // Laura llegó a medias; la pendiente de pago no cuenta
    filter(/^Todos/);
    expect(codes()).toEqual(['DIV-C13A27', 'DIV-C13A40', 'DIV-C13A35']);
  });

  it('una reserva que llega completa pasa de «Faltan» a «Llegaron» al marcarla', async () => {
    allArrivedMock.mockResolvedValue();
    await mount();
    filter(/^Faltan/);
    fireEvent.click(markAll(CAMILO));
    expect(codes()).toEqual(['DIV-C13A27']);
    expect(text(screen.getByRole('button', { name: /^Llegaron/ }))).toBe('Llegaron 4');
  });

  it('al marcar a la última persona que faltaba, su reserva sale de «Faltan»', async () => {
    attendanceMock.mockResolvedValue();
    await mount();
    filter(/^Faltan/);
    fireEvent.click(mark(SEBASTIAN));
    expect(codes()).toEqual(['DIV-C13A40']);
    expect(text(screen.getByRole('button', { name: /^Faltan/ }))).toBe('Faltan 3');
  });

  it('la búsqueda ignora mayúsculas y tildes, mira el nombre, el código y a los acompañantes, y mantiene el filtro', async () => {
    await mount();
    search('ARISTIZABAL');
    expect(codes()).toEqual(['DIV-C13A40']);
    search('c13a27');
    expect(codes()).toEqual(['DIV-C13A27']);
    search('sebastian');
    expect(codes()).toEqual(['DIV-C13A27']);
    filter(/^Llegaron/);
    search('camilo');
    expect(screen.getByText('Ningún viajero coincide con la búsqueda.')).toBeTruthy(); // Camilo no llegó: la búsqueda se suma al filtro
  });

  it('sin coincidencias lo dice y no muestra ninguna fila', async () => {
    await mount();
    search('zzz');
    expect(table().getByText('Ningún viajero coincide con la búsqueda.')).toBeTruthy();
    expect(codes()).toEqual([]);
    search('');
    expect(codes()).toHaveLength(3);
  });

  it('sin llegadas, «Llegaron» lo dice; con todos llegados, «Faltan» también', async () => {
    await mount(sheet({ bookings: [camilo] }));
    filter(/^Llegaron/);
    expect(table().getByText('Todavía no ha llegado nadie.')).toBeTruthy();
    cleanup();
    await mount(sheet({ bookings: [lauraComplete] }));
    filter(/^Faltan/);
    expect(table().getByText('Ya llegaron todos.')).toBeTruthy();
  });
});

describe('Página de la salida · hoja impresa', () => {
  /** Lo que se ve en pantalla: el ancestro con `print:hidden` que envuelve la cabecera y la lista. */
  const screenView = () => screen.getByRole('button', { name: 'Imprimir manifiesto' }).closest('.print\\:hidden')!;

  it('la planilla es lo único que se imprime: está oculta en pantalla y se muestra al imprimir', async () => {
    await mount();
    const manifest = screen.getByTestId('print-manifest');
    expect(manifest.className.split(' ')).toEqual(expect.arrayContaining(['hidden', 'print:block']));
    expect(manifest.closest('.print\\:hidden')).toBeNull();
    expect(text(manifest)).toContain('Aventuras Antioquia');
    expect(text(manifest)).toContain('RNT 123456');
  });

  it('la cabecera, el aviso, la tabla y el pie de la pantalla se ocultan al imprimir para no repetir nada', async () => {
    await mount();
    const view = screenView();
    expect(view.contains(screen.getByRole('heading', { level: 1 }))).toBe(true);
    expect(view.contains(screen.getByRole('link', { name: 'Comuna 13 + cable tour' }))).toBe(true);
    expect(view.contains(screen.getByRole('table', { name: /^Viajeros de la salida/ }))).toBe(true);
    expect(view.contains(screen.getByTestId('departure-totals'))).toBe(true);
    expect(view.contains(screen.getByText(/acompañantes por registrar/))).toBe(true);
    expect(view.contains(screen.getByTestId('print-manifest'))).toBe(false);
  });

  it('ya no hay un encabezado de impresión aparte: la agencia y «Generada el» salen una sola vez, en la planilla', async () => {
    await mount();
    expect(screen.queryByTestId('print-header')).toBeNull();
    expect(screen.getAllByText('Aventuras Antioquia')).toHaveLength(1);
    expect(screen.getAllByText('Generada el 25 de octubre de 2026, 12:00 p. m.')).toHaveLength(1);
  });

  it('al imprimir la tabla de la pantalla no cambia de columnas: sigue con «Llegada» y la planilla trae «Llegó» y «Firma»', async () => {
    await mount();
    act(() => void window.dispatchEvent(new Event('beforeprint')));
    expect(table().getAllByRole('columnheader').map((c) => text(c)).at(-1)).toBe('Llegada');
    const manifestHeaders = within(screen.getByTestId('print-manifest')).getAllByRole('columnheader').map((c) => text(c));
    expect(manifestHeaders.slice(-2)).toEqual(['Llegó', 'Firma']);
    act(() => void window.dispatchEvent(new Event('afterprint')));
    expect(table().getAllByRole('columnheader').map((c) => text(c)).at(-1)).toBe('Llegada');
  });

  it('la planilla sale de la misma salida: una fila por persona, con los acompañantes sin datos en blanco', async () => {
    await mount();
    const manifest = within(screen.getByTestId('print-manifest'));
    expect(manifest.getAllByRole('row')).toHaveLength(1 + 5);
    expect(manifest.getByText('5 viajeros · 2 reservas')).toBeTruthy();
    expect(manifest.getByText('Acompañante 2 de Camilo A.')).toBeTruthy();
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
  /** Abre una recarga (como al volver a la ventana) que se queda esperando; devuelve cómo resolverla. */
  function startRefresh() {
    const refresh = deferred<DepartureSheet | null>();
    sheetMock.mockReturnValueOnce(refresh.promise);
    act(() => void refreshAll());
    return (data: DepartureSheet | null) => act(async () => refresh.resolve(data));
  }
  /** La reserva de Camilo con la llegada de cada cupo como la traería la base. */
  const camiloWith = (attendance: (boolean | null)[]) => departureBooking({ ...camiloParts, attendance });

  it('una recarga que llega mientras se guarda no vuelve a poner el valor viejo, ni mientras guarda ni después', async () => {
    const save = deferred<void>();
    attendanceMock.mockReturnValue(save.promise);
    await mount();
    const resolveRefresh = startRefresh();
    fireEvent.click(mark(CAMILO));
    await resolveRefresh(sheet()); // la base todavía devolvía a Camilo sin registrar
    expect(group(CAMILO)).toContain('Llegó');
    await act(async () => save.resolve());
    expect(group(CAMILO)).toContain('Llegó');
    expect(footer()).toBe('5 viajeros confirmados · 2 de 5 llegaron · 2 por pagar');
  });

  it('una recarga abierta antes de guardar y resuelta después de guardar tampoco pisa lo guardado', async () => {
    attendanceMock.mockResolvedValue();
    await mount();
    const resolveRefresh = startRefresh();
    fireEvent.click(mark(CAMILO));
    await waitFor(() => expect(undo(CAMILO).getAttribute('aria-disabled')).toBe('false'));
    await resolveRefresh(sheet());
    expect(group(CAMILO)).toContain('Llegó');
  });

  it('un «Deshacer» tampoco lo pisa una recarga que todavía traía la llegada', async () => {
    attendanceMock.mockResolvedValue();
    await mount();
    const resolveRefresh = startRefresh();
    fireEvent.click(undo(LAURA));
    await waitFor(() => expect(mark(LAURA).getAttribute('aria-disabled')).toBe('false'));
    await resolveRefresh(sheet()); // la base todavía devolvía a Laura como llegada
    expect(group(LAURA)).not.toContain('Llegó');
    expect(footer()).toContain('0 de 5 llegaron');
  });

  it('la recarga sí trae lo que cambió en las demás personas, también de la misma reserva, aunque una esté guardando', async () => {
    attendanceMock.mockReturnValue(new Promise(() => {}));
    await mount();
    const resolveRefresh = startRefresh();
    fireEvent.click(mark(CAMILO));
    // Otro dispositivo marcó a Sebastián y al segundo acompañante de Camilo; a Camilo la base aún lo traía sin registrar.
    await resolveRefresh(sheet({ bookings: [lauraComplete, camiloWith([null, null, true]), valentina] }));
    expect(group(SEBASTIAN)).toContain('Llegó');
    expect(group(CAMILO_2)).toContain('Llegó');
    expect(group(CAMILO)).toContain('Llegó');
    expect(mark(CAMILO_1)).toBeTruthy();
    expect(footer()).toBe('5 viajeros confirmados · 4 de 5 llegaron · 2 por pagar');
  });

  it('si el guardado falla después de que la recarga trajo otro valor, no vuelve al valor de antes del clic', async () => {
    const save = deferred<void>();
    attendanceMock.mockReturnValue(save.promise);
    await mount();
    const resolveRefresh = startRefresh();
    fireEvent.click(mark(CAMILO));
    await resolveRefresh(sheet({ bookings: [laura, camiloWith([false]), valentina] })); // otro dispositivo anotó que no se presentó
    await act(async () => save.reject(new Error('Failed to fetch')));
    expect(noShow(CAMILO).getAttribute('aria-pressed')).toBe('true');
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('«Marcar todos» tampoco lo pisa una recarga abierta antes', async () => {
    allArrivedMock.mockResolvedValue();
    await mount();
    const resolveRefresh = startRefresh();
    fireEvent.click(markAll(CAMILO));
    await waitFor(() => expect(undo(CAMILO).getAttribute('aria-disabled')).toBe('false'));
    await resolveRefresh(sheet());
    for (const name of [CAMILO, CAMILO_1, CAMILO_2]) expect(group(name)).toContain('Llegó');
    expect(footer()).toBe('5 viajeros confirmados · 4 de 5 llegaron · 2 por pagar');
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
    expect(mark(CAMILO).getAttribute('aria-disabled')).toBe('true');

    act(() => void vi.advanceTimersByTime(60_000)); // 00:00:30 del 26
    expect(screen.getByText('Hoy')).toBeTruthy();
    expect(screen.queryByText('El check-in se abre el día de la salida.')).toBeNull();
    expect(mark(CAMILO).getAttribute('aria-disabled')).toBe('false');
  });
});
