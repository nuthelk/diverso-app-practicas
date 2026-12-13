import { describe, expect, it } from 'vitest';
import {
  ageAtDeparture,
  ageText,
  arrivalCounts,
  canMarkAll,
  checkinNotice,
  checkinWindow,
  clockText,
  collectedOn,
  departureManifest,
  departureStateText,
  departureTotals,
  generatedText,
  missingCompanions,
  occupancyText,
  seatKey,
  seatName,
  shortName,
  totalsText,
  visibleBookings,
  withAttendance,
} from '@/features/departures/model/departure';
import { departureBooking, expiredDataDepartureBooking, pendingDepartureBooking, planBuyer, planDate, traveler } from '@tests/fixtures';

/** Un instante a las 12:00 (hora de Bogotá, UTC−5) del día dado. */
const noonBogota = (day: string) => new Date(`${day}T17:00:00Z`);

describe('edad a la salida', () => {
  it('cuenta los años cumplidos el día de la salida, no hoy', () => {
    expect(ageAtDeparture('1996-03-14', '2026-10-25')).toEqual({ years: 30, minor: false });
    expect(ageAtDeparture('1996-10-26', '2026-10-25')).toEqual({ years: 29, minor: false });
  });

  it('es menor de edad hasta el día anterior a cumplir 18, y adulta el día que los cumple', () => {
    expect(ageAtDeparture('2008-10-26', '2026-10-25')).toEqual({ years: 17, minor: true });
    expect(ageAtDeparture('2008-10-25', '2026-10-25')).toEqual({ years: 18, minor: false });
  });

  it('sin fecha de nacimiento no hay edad', () => {
    expect(ageAtDeparture(null, '2026-10-25')).toBeNull();
  });

  it('escribe «1 año» y «30 años»', () => {
    expect(ageText(1)).toBe('1 año');
    expect(ageText(30)).toBe('30 años');
  });
});

describe('ventana del check-in', () => {
  it('antes del día de la salida está cerrada («before»), hasta el último segundo del día anterior', () => {
    expect(checkinWindow('2026-10-25', new Date('2026-10-25T04:59:59Z'))).toBe('before');
  });

  it('se abre a las 00:00 de Bogotá del día de la salida', () => {
    expect(checkinWindow('2026-10-25', new Date('2026-10-25T05:00:00Z'))).toBe('open');
  });

  it('sigue abierta hasta el final del segundo día después de la salida', () => {
    expect(checkinWindow('2026-10-25', new Date('2026-10-28T04:59:59Z'))).toBe('open');
  });

  it('se cierra a las 00:00 de Bogotá del tercer día después de la salida', () => {
    expect(checkinWindow('2026-10-25', new Date('2026-10-28T05:00:00Z'))).toBe('closed');
  });

  it('cuenta el día en Bogotá aunque en UTC ya sea otro', () => {
    // 2026-10-26 02:00 UTC es todavía el 25 (21:00) en Bogotá.
    expect(checkinWindow('2026-10-25', new Date('2026-10-26T02:00:00Z'))).toBe('open');
  });

  it('dice por qué no se puede registrar, y nada si está abierta', () => {
    expect(checkinNotice('before')).toBe('El check-in se abre el día de la salida.');
    expect(checkinNotice('closed')).toBe('El check-in se cerró: solo se puede registrar hasta 2 días después de la salida.');
    expect(checkinNotice('open')).toBeNull();
  });
});

describe('estado de la salida', () => {
  it('«Hoy» el día de la salida', () => {
    expect(departureStateText('2026-10-25', noonBogota('2026-10-25'))).toBe('Hoy');
  });

  it('«Faltan N días» antes, con «Falta 1 día» en singular', () => {
    expect(departureStateText('2026-10-30', noonBogota('2026-10-25'))).toBe('Faltan 5 días');
    expect(departureStateText('2026-10-26', noonBogota('2026-10-25'))).toBe('Falta 1 día');
  });

  it('«Ya salió» después', () => {
    expect(departureStateText('2026-10-20', noonBogota('2026-10-25'))).toBe('Ya salió');
  });
});

describe('ocupación', () => {
  it('«9 de 13 · 4 libres», con «1 libre» en singular', () => {
    expect(occupancyText(planDate({ fecha: '2026-10-25', cupo_total: 13, cupo_disponible: 4 }))).toBe('9 de 13 · 4 libres');
    expect(occupancyText(planDate({ fecha: '2026-10-25', cupo_total: 13, cupo_disponible: 1 }))).toBe('12 de 13 · 1 libre');
    expect(occupancyText(planDate({ fecha: '2026-10-25', cupo_total: 13, cupo_disponible: 0 }))).toBe('13 de 13 · 0 libres');
  });
});

describe('acompañantes que faltan', () => {
  it('en una reserva pagada son los cupos sin acompañante registrado', () => {
    expect(missingCompanions(departureBooking({ bookingId: 'b', pax: 4, companions: [traveler()] }))).toBe(2);
    expect(missingCompanions(departureBooking({ bookingId: 'b', pax: 2 }))).toBe(0);
    expect(missingCompanions(departureBooking({ bookingId: 'b', pax: 1, companions: [] }))).toBe(0);
  });

  it('una reserva sin pagar no los reclama: todavía no hay datos', () => {
    expect(missingCompanions(pendingDepartureBooking({ bookingId: 'b', pax: 3 }))).toBe(0);
  });

  it('una reserva pagada cuyos datos ya no se comparten (más de 30 días) no los reclama: no hay datos que comparar', () => {
    expect(missingCompanions(expiredDataDepartureBooking({ bookingId: 'b', pax: 3 }))).toBe(0);
  });
});

describe('totales', () => {
  const bookings = [
    departureBooking({ bookingId: 'b1', pax: 2, attendance: [true, false] }),
    departureBooking({ bookingId: 'b2', pax: 3, companions: [] }),
    departureBooking({ bookingId: 'b3', pax: 1, status: 'completada', attendance: [true], companions: [] }),
    pendingDepartureBooking({ bookingId: 'b4', pax: 2, arrived: 2 }),
  ];

  it('cuenta personas confirmadas (pagadas), llegadas, por pagar, acompañantes sin datos y reservas', () => {
    expect(departureTotals(bookings)).toEqual({ confirmed: 6, arrived: 2, pending: 2, missingCompanions: 2, reservations: 4 });
  });

  it('una reserva pagada sin datos cuenta como confirmada pero no suma acompañantes que faltan', () => {
    const totals = departureTotals([expiredDataDepartureBooking({ bookingId: 'b', pax: 3, arrived: 2 })]);
    expect(totals).toEqual({ confirmed: 3, arrived: 2, pending: 0, missingCompanions: 0, reservations: 1 });
  });

  it('las llegadas de una reserva sin pagar no suman', () => {
    expect(departureTotals([pendingDepartureBooking({ bookingId: 'b', arrived: 2 })]).arrived).toBe(0);
  });

  it('con la ventana abierta o cerrada: «6 viajeros confirmados · 2 de 6 llegaron · 2 por pagar»', () => {
    const totals = departureTotals(bookings);
    expect(totalsText(totals, 'open')).toBe('6 viajeros confirmados · 2 de 6 llegaron · 2 por pagar');
    expect(totalsText(totals, 'closed')).toBe('6 viajeros confirmados · 2 de 6 llegaron · 2 por pagar');
  });

  it('antes de la salida no hay llegadas que contar', () => {
    expect(totalsText(departureTotals(bookings), 'before')).toBe('6 viajeros confirmados · 2 por pagar');
  });

  it('un solo viajero confirmado va en singular', () => {
    const one = departureTotals([departureBooking({ bookingId: 'b', pax: 1, companions: [] })]);
    expect(totalsText(one, 'before')).toBe('1 viajero confirmado · 0 por pagar');
  });
});

describe('la llegada de cada persona', () => {
  const sebastian = traveler({ fullName: 'Sebastián Vélez Ríos' });
  const booking = departureBooking({ bookingId: 'b', pax: 3, companions: [sebastian] });
  const at = '2026-10-25T17:00:00Z';

  it('cada cupo trae su orden, quién es y su llegada; el que no tiene acompañante registrado no trae a nadie', () => {
    expect(booking.seats.map((seat) => [seat.order, seat.traveler?.fullName ?? null, seat.attendance])).toEqual([
      [0, 'Laura Vélez Restrepo', null],
      [1, 'Sebastián Vélez Ríos', null],
      [2, null, null],
    ]);
  });

  it('marcar a una persona cambia solo su cupo y el total de la reserva cuenta a quienes llegaron', () => {
    const marked = withAttendance(booking, 1, { attendance: true, attendanceAt: at });
    expect(marked.seats.map((seat) => seat.attendance)).toEqual([null, true, null]);
    expect(marked.seats[1].attendanceAt).toBe(at);
    expect(marked.arrived).toBe(1);
    expect(booking.seats[1].attendance).toBeNull(); // no cambia la reserva que recibió
  });

  it('«no se presentó» queda registrado pero no suma: con solo ausentes el total es 0, no «sin registrar»', () => {
    const absent = withAttendance(booking, 0, { attendance: false, attendanceAt: at });
    expect(absent.arrived).toBe(0);
    expect(withAttendance(absent, 2, { attendance: true, attendanceAt: at }).arrived).toBe(1);
  });

  it('al borrar el último registro la reserva vuelve a «sin registrar» (null)', () => {
    const marked = withAttendance(booking, 2, { attendance: true, attendanceAt: at });
    const cleared = withAttendance(marked, 2, { attendance: null, attendanceAt: null });
    expect(cleared.arrived).toBeNull();
    expect(cleared.seats[2]).toMatchObject({ attendance: null, attendanceAt: null });
  });

  it('un cupo que no es de la reserva no cambia nada', () => {
    expect(withAttendance(booking, 7, { attendance: true, attendanceAt: at })).toEqual(booking);
  });

  it('nombra a cada persona: su nombre o, sin datos, «Acompañante N de <quien compra>»', () => {
    expect(seatName(booking, booking.seats[0])).toBe('Laura Vélez Restrepo');
    expect(seatName(booking, booking.seats[1])).toBe('Sebastián Vélez Ríos');
    expect(seatName(booking, booking.seats[2])).toBe('Acompañante 2 de Laura Vélez Restrepo');
  });

  it('la clave de un cupo distingue la reserva y la persona', () => {
    expect(seatKey('b-1', 0)).not.toBe(seatKey('b-1', 1));
    expect(seatKey('b-1', 1)).not.toBe(seatKey('b-2', 1));
  });
});

describe('«Marcar todos»', () => {
  it('se ofrece en una reserva de varias personas mientras alguien esté sin registrar', () => {
    expect(canMarkAll(departureBooking({ bookingId: 'b', pax: 3 }))).toBe(true);
    expect(canMarkAll(departureBooking({ bookingId: 'b', pax: 3, attendance: [true] }))).toBe(true);
  });

  it('no en una reserva de una persona, ni cuando ya están todos registrados', () => {
    expect(canMarkAll(departureBooking({ bookingId: 'b', pax: 1, companions: [] }))).toBe(false);
    expect(canMarkAll(departureBooking({ bookingId: 'b', pax: 2, attendance: [true, true] }))).toBe(false);
  });

  it('tampoco si alguien quedó como «no se presentó»: marcaría como llegada a quien no vino', () => {
    expect(canMarkAll(departureBooking({ bookingId: 'b', pax: 3, attendance: [true, false] }))).toBe(false);
  });

  it('una reserva sin datos no tiene a quién marcar', () => {
    expect(canMarkAll(pendingDepartureBooking({ bookingId: 'b', pax: 3 }))).toBe(false);
  });
});

describe('planilla: un renglón por persona', () => {
  it('cada reserva pagada trae a quien compra, sus acompañantes y un hueco por cada cupo sin datos, numerados de corrido', () => {
    const sebastian = traveler({ fullName: 'Sebastián Vélez Ríos' });
    const manifest = departureManifest([
      departureBooking({ bookingId: 'b1', pax: 3, companions: [sebastian] }),
      pendingDepartureBooking({ bookingId: 'b2' }),
      expiredDataDepartureBooking({ bookingId: 'b3', pax: 2 }),
    ]);
    expect(manifest.paid.map(({ rows }) => rows.map((row) => [row.number, row.traveler?.fullName ?? null, row.companion]))).toEqual([
      [
        [1, 'Laura Vélez Restrepo', 0],
        [2, 'Sebastián Vélez Ríos', 1],
        [3, null, 2],
      ],
      [[4, 'Valentina R.', 0]], // pagada sin datos: solo quien compra, con su nombre corto
    ]);
    expect(manifest.pending.map((b) => b.bookingId)).toEqual(['b2']);
    expect(manifest.blankRows).toBe(1);
  });
});

describe('«Generada el …»', () => {
  it('escribe el día y la hora de Bogotá', () => {
    // 20:45 UTC es la 15:45 en Bogotá.
    const written = generatedText(new Date('2026-12-07T20:45:00Z')).replace(/[\s\u00a0\u202f]+/g, ' ');
    expect(written).toBe('Generada el 7 de diciembre de 2026, 3:45 p. m.');
  });
});

describe('nombre corto', () => {
  it('es el primer nombre y la inicial del siguiente, como lo da la base a quien no ha pagado', () => {
    expect(shortName('Laura Vélez Restrepo')).toBe('Laura V.');
    expect(shortName('Camilo Aristizábal Mejía')).toBe('Camilo A.');
  });

  it('con una sola palabra la deja como está y ignora los espacios de sobra', () => {
    expect(shortName('Viajero')).toBe('Viajero');
    expect(shortName('  Mariana   Ochoa Duque ')).toBe('Mariana O.');
  });

  it('un nombre que ya es corto («Valentina R.») no se acorta de nuevo', () => {
    expect(shortName('Valentina R.')).toBe('Valentina R.');
  });
});

describe('lo recaudado por una salida', () => {
  it('suma lo que pagaron las reservas pagadas de esa fecha, confirmadas y completadas', () => {
    const buyers = [
      planBuyer({ bookingId: 'a', planDateId: 'f-1', amount: 258000 }),
      planBuyer({ bookingId: 'b', planDateId: 'f-1', amount: 129000, status: 'completada' }),
    ];
    expect(collectedOn(buyers, 'f-1')).toBe(387000);
  });

  it('no cuenta las pendientes de pago, las canceladas ni las reservas de otra fecha', () => {
    const buyers = [
      planBuyer({ bookingId: 'a', planDateId: 'f-1', amount: 258000 }),
      planBuyer({ bookingId: 'b', planDateId: 'f-1', amount: 129000, status: 'pendiente_pago' }),
      planBuyer({ bookingId: 'c', planDateId: 'f-1', amount: 129000, status: 'cancelada' }),
      planBuyer({ bookingId: 'd', planDateId: 'f-2', amount: 500000 }),
    ];
    expect(collectedOn(buyers, 'f-1')).toBe(258000);
    expect(collectedOn([], 'f-1')).toBe(0);
  });
});

describe('llegadas para el filtro «Todos / Llegaron / Faltan»', () => {
  const laura = departureBooking({ bookingId: 'b-laura', pax: 2, attendance: [true] });
  const camilo = departureBooking({ bookingId: 'b-camilo', pax: 3 });
  const mateo = departureBooking({ bookingId: 'b-mateo', pax: 1, attendance: [false] });
  const ana = departureBooking({ bookingId: 'b-ana', pax: 2, attendance: [true, true] });
  const valentina = pendingDepartureBooking({ bookingId: 'b-valentina', pax: 2 });
  const all = [laura, camilo, mateo, ana, valentina];

  it('cuenta personas: todas las de la lista, las que llegaron y las confirmadas que faltan', () => {
    expect(arrivalCounts(all)).toEqual({ all: 10, arrived: 3, missing: 5 });
    expect(arrivalCounts([])).toEqual({ all: 0, arrived: 0, missing: 0 });
  });

  it('«Todos» no filtra nada', () => {
    expect(visibleBookings(all, 'all', '')).toEqual(all);
  });

  it('«Llegaron» deja las reservas con al menos una persona llegada', () => {
    expect(visibleBookings(all, 'arrived', '').map((b) => b.bookingId)).toEqual(['b-laura', 'b-ana']);
  });

  it('«Faltan» deja las pagadas a las que les falta gente (sin registrar, no se presentó o llegada parcial) y no las pendientes de pago', () => {
    expect(visibleBookings(all, 'missing', '').map((b) => b.bookingId)).toEqual(['b-laura', 'b-camilo', 'b-mateo']);
  });
});

describe('buscar un viajero', () => {
  const laura = departureBooking({
    bookingId: 'b-laura',
    code: 'DIV-C13A27',
    buyer: traveler({ fullName: 'Laura Vélez Restrepo', documentNumber: '1037654321' }),
    companions: [traveler({ fullName: 'Sebastián Vélez Ríos', documentNumber: '1020304050' })],
  });
  const camilo = departureBooking({
    bookingId: 'b-camilo',
    code: 'DIV-C13A40',
    buyer: traveler({ fullName: 'Camilo Aristizábal Mejía', documentNumber: '98765432' }),
    companions: [],
  });
  const valentina = pendingDepartureBooking({ bookingId: 'b-valentina', code: 'DIV-C13A35' });
  const all = [laura, camilo, valentina];
  const ids = (query: string) => visibleBookings(all, 'all', query).map((b) => b.bookingId);

  it('busca por el nombre de quien compra sin importar mayúsculas ni tildes', () => {
    expect(ids('aristizabal')).toEqual(['b-camilo']);
    expect(ids('  LAURA ')).toEqual(['b-laura']);
  });

  it('también por el nombre corto de quien no ha pagado, el código, el documento y el nombre de un acompañante', () => {
    expect(ids('valentina')).toEqual(['b-valentina']);
    expect(ids('c13a27')).toEqual(['b-laura']);
    expect(ids('98765')).toEqual(['b-camilo']);
    expect(ids('sebastian')).toEqual(['b-laura']);
  });

  it('sin coincidencias no deja nada y una búsqueda vacía deja todo', () => {
    expect(ids('zzz')).toEqual([]);
    expect(ids('')).toEqual(['b-laura', 'b-camilo', 'b-valentina']);
  });

  it('la búsqueda y el filtro se combinan', () => {
    expect(visibleBookings([{ ...laura, arrived: 2 }, camilo], 'arrived', 'camilo')).toEqual([]);
    expect(visibleBookings([{ ...laura, arrived: 2 }, camilo], 'arrived', 'laura').map((b) => b.bookingId)).toEqual(['b-laura']);
  });

  it('un cupo sin datos no rompe la búsqueda ni coincide con nada', () => {
    const old = departureBooking({ bookingId: 'b-vieja', code: 'DIV-OLD9', pax: 3, companions: [] });
    expect(visibleBookings([old], 'all', 'null')).toEqual([]);
    expect(visibleBookings([old], 'all', 'old9')).toEqual([old]);
  });
});

describe('la hora de una llegada', () => {
  it('se escribe «6:48 a. m.» en hora de Bogotá', () => {
    // 11:48 UTC es la 6:48 en Bogotá.
    const spaced = (text: string) => text.replace(/[\s\u00a0\u202f]+/g, ' ');
    expect(spaced(clockText('2026-10-25T11:48:00Z'))).toBe('6:48 a. m.');
    expect(spaced(clockText('2026-10-25T20:05:00Z'))).toBe('3:05 p. m.');
  });
});
