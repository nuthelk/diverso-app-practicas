import { describe, expect, it } from 'vitest';
import {
  ageAtDeparture,
  ageText,
  arrivalSummary,
  checkinNotice,
  checkinWindow,
  departureStateText,
  departureTotals,
  generatedText,
  missingCompanions,
  occupancyText,
  shortName,
  totalsText,
} from '@/features/departures/model/departure';
import { departureBooking, expiredDataDepartureBooking, pendingDepartureBooking, planDate, traveler } from '@tests/fixtures';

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
  it('en una reserva pagada son las personas menos quien compra y los acompañantes registrados', () => {
    expect(missingCompanions(departureBooking({ bookingId: 'b', pax: 4, companions: [traveler()] }))).toBe(2);
    expect(missingCompanions(departureBooking({ bookingId: 'b', pax: 2 }))).toBe(0);
    expect(missingCompanions(departureBooking({ bookingId: 'b', pax: 1, companions: [] }))).toBe(0);
  });

  it('nunca es negativo', () => {
    expect(missingCompanions(departureBooking({ bookingId: 'b', pax: 1, companions: [traveler(), traveler()] }))).toBe(0);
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
    departureBooking({ bookingId: 'b1', pax: 2, arrived: 1 }),
    departureBooking({ bookingId: 'b2', pax: 3, arrived: null, companions: [] }),
    departureBooking({ bookingId: 'b3', pax: 1, status: 'completada', arrived: 1, companions: [] }),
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

describe('resumen de llegadas de una reserva', () => {
  it('sin registrar o sin presentarse no hay resumen: lo dicen los botones', () => {
    expect(arrivalSummary(departureBooking({ bookingId: 'b', arrived: null }))).toBeNull();
    expect(arrivalSummary(departureBooking({ bookingId: 'b', arrived: 0 }))).toBeNull();
  });

  it('dice cuántas personas faltan o que llegaron todas', () => {
    expect(arrivalSummary(departureBooking({ bookingId: 'b', pax: 3, arrived: 1 }))).toBe('Faltan 2');
    expect(arrivalSummary(departureBooking({ bookingId: 'b', pax: 3, arrived: 2 }))).toBe('Falta 1');
    expect(arrivalSummary(departureBooking({ bookingId: 'b', pax: 3, arrived: 3 }))).toBe('Llegaron todos');
    expect(arrivalSummary(departureBooking({ bookingId: 'b', pax: 1, arrived: 1 }))).toBe('Llegó');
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
