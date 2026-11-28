import { bogotaClock, bogotaDay, bogotaInstant, bogotaTimeText, todayInBogota } from '@/core/utils/bogota-time';
import { localDate, dateToIso, utcDate } from '@/core/utils/dates';

/** «Hoy» para el servidor es la fecha de Bogotá (UTC-5 todo el año), no la del reloj del teléfono. */
describe('todayInBogota', () => {
  test('a las 21:00 en Bogotá (02:00 UTC del día siguiente) sigue siendo la fecha de Bogotá', () => {
    expect(todayInBogota(utcDate(2026, 11, 3, 2, 0))).toEqual(localDate(2026, 11, 2));
  });

  test('hasta las 23:59 Bogotá es el mismo día; a las 00:00 Bogotá (05:00 UTC) cambia', () => {
    expect(todayInBogota(utcDate(2026, 11, 3, 4, 59))).toEqual(localDate(2026, 11, 2));
    expect(todayInBogota(utcDate(2026, 11, 3, 5, 0))).toEqual(localDate(2026, 11, 3));
  });

  test('a media mañana UTC es el mismo día', () => {
    expect(todayInBogota(utcDate(2026, 11, 2, 15, 0))).toEqual(localDate(2026, 11, 2));
  });

  test('da lo mismo si el instante llega en UTC o en hora local', () => {
    // En JS un Date es un instante: «toLocal» no existe, pero el mismo instante armado desde los
    // campos locales debe dar la misma fecha.
    const utc = utcDate(2026, 11, 3, 2, 0);
    const local = localDate(
      utc.getFullYear(),
      utc.getMonth() + 1,
      utc.getDate(),
      utc.getHours(),
      utc.getMinutes(),
    );
    expect(todayInBogota(local)).toEqual(todayInBogota(utc));
  });

  test('sin argumento usa el reloj real y se puede escribir como YYYY-MM-DD', () => {
    const expected = new Date(Date.now() - 5 * 3600_000);
    expect(todayInBogota()).toEqual(
      localDate(expected.getUTCFullYear(), expected.getUTCMonth() + 1, expected.getUTCDate()),
    );
    expect(dateToIso(localDate(2026, 11, 2))).toBe('2026-11-02');
  });
});

/**
 * Lo que se le muestra al viajero (horas de salida, vencimientos, «hoy») se lee en el reloj de
 * Bogotá, no en el del teléfono: con el proceso en otra zona, los campos locales del `Date` darían
 * otra hora y, cerca de la medianoche, otro día. Todo se arma con instantes UTC (`utcDate`).
 */
describe('bogotaClock', () => {
  test('una salida a las 11:00 UTC son las 06:00 en Bogotá, el mismo día', () => {
    expect(bogotaClock(utcDate(2026, 12, 2, 11, 0))).toEqual({ year: 2026, month: 12, day: 2, weekday: 3, hour: 6, minute: 0 });
  });

  test('a las 03:30 UTC del 2 de diciembre en Bogotá todavía es el martes 1 a las 22:30', () => {
    expect(bogotaClock(utcDate(2026, 12, 2, 3, 30))).toEqual({ year: 2026, month: 12, day: 1, weekday: 2, hour: 22, minute: 30 });
  });

  test('año nuevo: 04:59 UTC sigue siendo 31 de diciembre; 05:00 UTC ya es el 1 de enero a medianoche', () => {
    expect(bogotaClock(utcDate(2027, 1, 1, 4, 59))).toMatchObject({ year: 2026, month: 12, day: 31, hour: 23, minute: 59 });
    expect(bogotaClock(utcDate(2027, 1, 1, 5, 0))).toMatchObject({ year: 2027, month: 1, day: 1, hour: 0, minute: 0 });
  });
});

describe('bogotaDay (el día de calendario de un instante en Bogotá)', () => {
  test('como medianoche local, la misma convención que las `date` de Postgres (`plan_dates.fecha`)', () => {
    expect(bogotaDay(utcDate(2026, 12, 2, 11, 0))).toEqual(localDate(2026, 12, 2));
    expect(bogotaDay(utcDate(2026, 12, 2, 3, 30))).toEqual(localDate(2026, 12, 1));
  });

  test('`todayInBogota` es el día de Bogotá del reloj', () => {
    const now = utcDate(2026, 12, 2, 3, 30);
    expect(todayInBogota(now)).toEqual(bogotaDay(now));
  });
});

describe('bogotaTimeText («HH:mm» de 24 horas en Bogotá)', () => {
  test('una salida a las 11:00 UTC se lee «06:00» aunque el proceso corra en otra zona', () => {
    expect(bogotaTimeText(utcDate(2026, 12, 2, 11, 0))).toBe('06:00');
  });

  test('cerca de la medianoche UTC: «22:30» y «00:05», con dos dígitos', () => {
    expect(bogotaTimeText(utcDate(2026, 12, 2, 3, 30))).toBe('22:30');
    expect(bogotaTimeText(utcDate(2026, 12, 2, 5, 5))).toBe('00:05');
  });
});

describe('bogotaInstant (el instante de una hora de reloj en Bogotá)', () => {
  test('el 2 de diciembre a las 06:00 en Bogotá son las 11:00 UTC', () => {
    expect(bogotaInstant(2026, 12, 2, 6, 0)).toEqual(utcDate(2026, 12, 2, 11, 0));
  });

  test('sin hora es la medianoche de Bogotá (05:00 UTC); de 19:00 en adelante cae en el día UTC siguiente', () => {
    expect(bogotaInstant(2026, 12, 2)).toEqual(utcDate(2026, 12, 2, 5, 0));
    expect(bogotaInstant(2026, 12, 2, 21, 15)).toEqual(utcDate(2026, 12, 3, 2, 15));
  });

  test('ida y vuelta con bogotaClock', () => {
    expect(bogotaClock(bogotaInstant(2026, 11, 29, 7, 45))).toMatchObject({ year: 2026, month: 11, day: 29, hour: 7, minute: 45 });
  });
});
