import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import PrintManifest from '@/features/departures/components/PrintManifest';
import type { DepartureSheet } from '@/features/departures/model/departure';
import { departureBooking, departureSheet, expiredDataDepartureBooking, pendingDepartureBooking, text, TODAY_BOGOTA, traveler } from '@tests/fixtures';

afterEach(cleanup);

const sebastian = traveler({
  fullName: 'Sebastián Vélez Ríos',
  documentNumber: '1020304050',
  birthDate: '1994-07-02',
  phone: '3201112233',
  emergencyPhone: null,
  email: null,
});
const laura = departureBooking({ bookingId: 'b-laura', code: 'DIV-C13A27', pax: 2, companions: [sebastian] });
const camilo = departureBooking({
  bookingId: 'b-camilo',
  code: 'DIV-C13A40',
  pax: 3,
  buyer: traveler({ fullName: 'Camilo Aristizábal Mejía', documentNumber: '98765432', birthDate: '1988-10-09', phone: '301 775 0912', email: 'camilo.aristi@gmail.com' }),
  companions: [],
});
const valentina = pendingDepartureBooking({ bookingId: 'b-valentina', code: 'DIV-C13A35', pax: 2 });

function mount(sheet: DepartureSheet = departureSheet({ bookings: [laura, camilo, valentina] })) {
  return render(<PrintManifest sheet={sheet} now={TODAY_BOGOTA} />);
}

/** El texto con un espacio entre sus bloques: `textContent` junta celdas y campos vecinos sin separarlos. */
function words(el: Element | null): string {
  const copy = el!.cloneNode(true) as Element;
  for (const child of copy.querySelectorAll('*')) child.after(' ');
  return text(copy);
}

const manifest = () => within(screen.getByTestId('print-manifest'));
/** Las filas del cuerpo de la tabla: una por persona. */
const bodyRows = () => manifest().getAllByRole('row').slice(1);
const rowOf = (code: string) => bodyRows().filter((row) => text(row).includes(code));

describe('Planilla imprimible · encabezado', () => {
  it('lleva la agencia con su RNT a la izquierda y cuándo se generó a la derecha', () => {
    mount();
    expect(words(manifest().getByText('Aventuras Antioquia').parentElement)).toBe('Aventuras Antioquia RNT 123456');
    expect(manifest().getByText('Generada el 25 de octubre de 2026, 12:00 p. m.')).toBeTruthy();
  });

  it('se titula «Lista de viajeros» y explica que hay un renglón por persona', () => {
    mount();
    expect(manifest().getByRole('heading', { name: 'Lista de viajeros' })).toBeTruthy();
    expect(manifest().getByText(/Un renglón por persona\./)).toBeTruthy();
  });

  it('resume el plan, la fecha y hora, el punto de encuentro, la duración y los cupos', () => {
    mount();
    const info = (term: string) => words(manifest().getByText(term).parentElement);
    expect(info('Plan')).toBe('Plan Comuna 13 + cable tour Medellín · Urbano');
    expect(info('Fecha y hora')).toBe('Fecha y hora Domingo, 25 de octubre de 2026 9:00 a. m.');
    expect(info('Punto de encuentro')).toBe('Punto de encuentro Estación San Javier, salida 2 (Metro línea J)');
    expect(info('Duración')).toBe('Duración 5 horas');
    expect(info('Cupos')).toBe('Cupos 13 9 reservados');
  });

  it('omite lo que el modelo no tiene en vez de inventarlo', () => {
    const base = departureSheet({ bookings: [laura] });
    mount({ ...base, plan: { ...base.plan, punto_encuentro: '', duracion_texto: '', agencies: null } });
    expect(manifest().queryByText('Punto de encuentro')).toBeNull();
    expect(manifest().queryByText('Duración')).toBeNull();
    expect(manifest().queryByText(/RNT/)).toBeNull();
    expect(manifest().getByText('Generada el 25 de octubre de 2026, 12:00 p. m.')).toBeTruthy();
  });
});

describe('Planilla imprimible · tabla de viajeros', () => {
  it('es una tabla real con las columnas N.º, nombre, documento, nacimiento, contacto, emergencia, reserva, llegó y firma', () => {
    mount();
    expect(manifest().getAllByRole('columnheader').map((c) => text(c))).toEqual([
      'N.º',
      'Nombre completo',
      'Documento',
      'Fecha de nacimiento (edad)',
      'Contacto',
      'Emergencia',
      'Reserva',
      'Llegó',
      'Firma',
    ]);
    expect(manifest().getByRole('table', { name: /^Lista de viajeros de la salida del dom,? 25 (de )?oct/ })).toBeTruthy();
  });

  it('una reserva pagada con un acompañante con datos son dos renglones numerados con el mismo código', () => {
    mount();
    const [buyer, companion] = rowOf('DIV-C13A27');
    expect(words(buyer)).toBe('1 Laura Vélez Restrepo CC 1.037.654.321 14 de marzo de 1996 (30 años) 300 482 1177 laura.velez@gmail.com 3115550101 DIV-C13A27 2 personas');
    expect(words(companion)).toBe('2 Sebastián Vélez Ríos CC 1.020.304.050 2 de julio de 1994 (32 años) 3201112233 — DIV-C13A27');
    expect(rowOf('DIV-C13A27')).toHaveLength(2);
  });

  it('numera de corrido por orden de reserva: Laura 1 y 2, Camilo 3, 4 y 5', () => {
    mount();
    const numbers = bodyRows().map((row) => text(within(row).getAllByRole('cell')[0]));
    expect(numbers).toEqual(['1', '2', '3', '4', '5']);
    expect(text(bodyRows()[2])).toContain('Camilo Aristizábal Mejía');
  });

  it('un acompañante sin datos en Diverso es un renglón con líneas en blanco para llenar a mano', () => {
    mount();
    const [buyer, blank1, blank2] = rowOf('DIV-C13A40');
    expect(words(blank1)).toBe('4 Acompañante 1 de Camilo A. Nombre Documento Nacimiento Teléfono DIV-C13A40');
    expect(words(blank2)).toBe('5 Acompañante 2 de Camilo A. Nombre Documento Nacimiento Teléfono DIV-C13A40');
    expect(words(buyer)).toContain('301 775 0912 camilo.aristi@gmail.com');
  });

  it('con acompañantes registrados, el hueco sigue la cuenta: «Acompañante 2» tras el primero registrado', () => {
    const partial = departureBooking({ bookingId: 'b-parcial', code: 'DIV-PARC', pax: 3, companions: [sebastian] });
    mount(departureSheet({ bookings: [partial] }));
    const [, registered, blank] = rowOf('DIV-PARC');
    expect(text(registered)).toContain('Sebastián Vélez Ríos');
    expect(text(blank)).toContain('Acompañante 2 de Laura V.');
    expect(rowOf('DIV-PARC')).toHaveLength(3);
  });

  it('la nota de las filas en blanco aparece solo cuando hay alguna', () => {
    mount();
    expect(manifest().getByText(/Las filas en blanco son acompañantes sin datos en Diverso\./)).toBeTruthy();
    cleanup();
    mount(departureSheet({ bookings: [laura] }));
    expect(manifest().queryByText(/Las filas en blanco/)).toBeNull();
  });

  it('cada renglón tiene su casilla vacía de «Llegó» y su celda de «Firma» en blanco', () => {
    mount();
    for (const row of bodyRows()) {
      const cells = within(row).getAllByRole('cell');
      expect(within(cells.at(-2)!).getByRole('img', { name: 'Casilla para marcar la llegada' })).toBeTruthy();
      expect(text(cells.at(-1)!)).toBe('');
    }
  });

  it('la casilla sale vacía aunque el check-in ya haya registrado la llegada: se marca a mano', () => {
    mount(departureSheet({ bookings: [departureBooking({ bookingId: 'b-laura', code: 'DIV-C13A27', pax: 2, companions: [sebastian], attendance: [true, true] })] }));
    for (const row of bodyRows()) expect(text(within(row).getAllByRole('cell').at(-2)!)).toBe('');
  });

  it('a quien aún no cumple 18 el día de la salida le marca «Menor de edad»', () => {
    const child = traveler({ fullName: 'Mateo Vélez', documentType: 'rc', documentNumber: '1100', birthDate: '2008-10-26', phone: null });
    mount(departureSheet({ bookings: [departureBooking({ bookingId: 'b-1', companions: [child] })] }));
    const [buyer, companion] = bodyRows();
    expect(text(companion)).toContain('Registro civil 1100');
    expect(text(companion)).toContain('(17 años) Menor de edad');
    expect(text(buyer)).not.toContain('Menor de edad');
  });

  it('una cuenta borrada llega sin datos personales y no rompe la fila', () => {
    const deleted = departureBooking({
      bookingId: 'b-borrada',
      code: 'DIV-DEL1',
      pax: 1,
      companions: [],
      buyer: traveler({ fullName: 'Viajero', documentType: null, documentNumber: null, birthDate: null, phone: null, emergencyPhone: null, email: null }),
    });
    mount(departureSheet({ bookings: [deleted] }));
    expect(words(bodyRows()[0])).toBe('1 Viajero No registrado No registrada — — DIV-DEL1 1 persona');
  });

  it('una reserva pagada cuyos datos ya no se comparten sale con su nombre corto y el motivo, sin renglones en blanco', () => {
    const old = expiredDataDepartureBooking({ bookingId: 'b-vieja', code: 'DIV-OLD1', pax: 3 });
    mount(departureSheet({ date: '2026-10-20', bookings: [old] }));
    expect(bodyRows()).toHaveLength(1);
    expect(text(bodyRows()[0])).toContain('Valentina R.');
    expect(text(bodyRows()[0])).toContain('Datos no disponibles: se comparten hasta 30 días después del viaje.');
    expect(manifest().queryByText(/Acompañante \d de/)).toBeNull();
  });
});

describe('Planilla imprimible · reservas por pagar', () => {
  it('van en un recuadro aparte: nombre corto, personas, código y «Pendiente de pago», sin numerar ni entrar a la tabla', () => {
    mount();
    const box = within(manifest().getByRole('region', { name: 'Por pagar (no incluidas en el seguro)' }));
    expect(words(box.getByRole('listitem'))).toBe('Valentina R. 2 personas DIV-C13A35 Pendiente de pago');
    expect(text(box.getByText(/Solo se muestra el nombre corto/))).toMatch(/genera la planilla de nuevo\.$/);
    expect(rowOf('DIV-C13A35')).toHaveLength(0);
    expect(bodyRows()).toHaveLength(5);
  });

  it('no lleva documento, contacto ni casillas: es solo el nombre corto', () => {
    mount();
    const box = within(manifest().getByRole('region', { name: 'Por pagar (no incluidas en el seguro)' }));
    expect(box.queryByRole('img')).toBeNull();
    expect(text(box.getByRole('listitem'))).not.toMatch(/CC |@|Menor/);
  });

  it('sin reservas por pagar el recuadro no se dibuja', () => {
    mount(departureSheet({ bookings: [laura] }));
    expect(manifest().queryByRole('region', { name: /Por pagar/ })).toBeNull();
    expect(manifest().queryByText('Pendiente de pago')).toBeNull();
  });

  it('con solo reservas por pagar no hay tabla vacía y tampoco dice que nadie reserva', () => {
    mount(departureSheet({ bookings: [valentina] }));
    expect(manifest().queryByRole('table')).toBeNull();
    expect(manifest().getByRole('region', { name: /Por pagar/ })).toBeTruthy();
    expect(manifest().queryByText('Todavía nadie reserva esta salida.')).toBeNull();
  });
});

describe('Planilla imprimible · pie', () => {
  it('cuenta los viajeros y las reservas pagadas, sin las pendientes, y nombra la Ley 1581', () => {
    mount();
    expect(manifest().getByText('5 viajeros · 2 reservas')).toBeTruthy();
    expect(manifest().getByText('Datos compartidos para operar el viaje y el seguro (Ley 1581).')).toBeTruthy();
  });

  it('en singular dice «1 viajero · 1 reserva»', () => {
    mount(departureSheet({ bookings: [departureBooking({ bookingId: 'b-solo', pax: 1, companions: [] })] }));
    expect(manifest().getByText('1 viajero · 1 reserva')).toBeTruthy();
  });
});

describe('Planilla imprimible · sin reservas', () => {
  it('dice que todavía nadie reserva y no dibuja la tabla ni el pie de totales', () => {
    mount(departureSheet({ bookings: [] }));
    expect(manifest().getByText('Todavía nadie reserva esta salida.')).toBeTruthy();
    expect(manifest().queryByRole('table')).toBeNull();
    expect(manifest().queryByText(/viajeros? · /)).toBeNull();
    expect(manifest().getByText('Generada el 25 de octubre de 2026, 12:00 p. m.')).toBeTruthy();
  });
});

describe('Planilla imprimible · contrato de impresión', () => {
  it('se oculta en pantalla y solo se muestra al imprimir', () => {
    mount();
    expect(screen.getByTestId('print-manifest').className.split(' ')).toEqual(expect.arrayContaining(['hidden', 'print:block']));
  });

  it('cada renglón evita partirse entre páginas y la cabecera de la tabla es la que se repite', () => {
    mount();
    for (const row of bodyRows()) expect(row.className).toContain('break-inside-avoid');
    expect(manifest().getByRole('table').querySelector('thead')).toBeTruthy();
  });
});
