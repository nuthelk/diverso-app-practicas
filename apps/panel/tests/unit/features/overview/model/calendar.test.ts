import { describe, expect, it } from 'vitest';
import {
  rangeActivity,
  activityByDay,
  pickDay,
  calendarStatus,
  calendarMonth,
  moveFocus,
  travelerLevel,
} from '@/features/overview/model/calendar';
import { dayPeriod, rangePeriod, weekPeriod, presetPeriod } from '@/features/overview/model/period';

const TODAY_ISO = '2026-11-11';
const WEDNESDAY = new Date(Date.UTC(2026, 10, 11, 17, 0, 0));

/** Jueves 5: dos salidas (5 + 7); lunes 9: una de 24; jueves 12: una de 12; domingo 1-nov: una sin reservas. */
const activity = activityByDay([
  { date: '2026-11-05', booked: 5 },
  { date: '2026-11-05', booked: 7 },
  { date: '2026-11-09', booked: 24 },
  { date: '2026-11-12', booked: 12 },
  { date: '2026-11-01', booked: 0 },
]);

describe('nivelDeViajeros', () => {
  it('3 niveles fijos: 1–9, 10–19 y 20 o más; sin viajeros no hay nivel', () => {
    expect([0, 1, 9, 10, 19, 20, 150].map(travelerLevel)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
});

describe('actividad por día', () => {
  it('suma las salidas y los viajeros de cada día; los días sin salidas no aparecen', () => {
    expect(activity.get('2026-11-05')).toEqual({ departures: 2, travelers: 12 });
    expect(activity.get('2026-11-09')).toEqual({ departures: 1, travelers: 24 });
    expect(activity.get('2026-11-01')).toEqual({ departures: 1, travelers: 0 });
    expect(activity.has('2026-11-06')).toBe(false);
  });

  it('una salida cancelada no es actividad del día', () => {
    const withCancelled = activityByDay([
      { date: '2026-11-05', booked: 5, cancelled: false },
      { date: '2026-11-05', booked: 0, cancelled: true },
      { date: '2026-11-06', booked: 0, cancelled: true },
    ]);
    expect(withCancelled.get('2026-11-05')).toEqual({ departures: 1, travelers: 5 });
    expect(withCancelled.has('2026-11-06')).toBe(false);
  });

  it('actividadDeRango suma los días del rango, extremos incluidos', () => {
    expect(rangeActivity(activity, '2026-11-05', '2026-11-12')).toEqual({ departures: 4, travelers: 48 });
    expect(rangeActivity(activity, '2026-11-05', '2026-11-05')).toEqual({ departures: 2, travelers: 12 });
    expect(rangeActivity(activity, '2026-11-13', '2026-11-30')).toEqual({ departures: 0, travelers: 0 });
  });
});

describe('mesParaCalendario', () => {
  const month = (selection = presetPeriod('thisMonth', WEDNESDAY)) => calendarMonth(activity, '2026-11-17', WEDNESDAY, selection);
  const day = (iso: string, selection?: Parameters<typeof month>[0]) =>
    month(selection).weeks.flatMap((s) => s.days).find((d) => d.date === iso)!;

  it('el título y las semanas de lunes a domingo que cubren el mes, con días de los meses vecinos', () => {
    const { title, weeks } = month();
    expect(title).toBe('Noviembre de 2026');
    expect(weeks.map((s) => [s.monday, s.sunday])).toEqual([
      ['2026-10-26', '2026-11-01'],
      ['2026-11-02', '2026-11-08'],
      ['2026-11-09', '2026-11-15'],
      ['2026-11-16', '2026-11-22'],
      ['2026-11-23', '2026-11-29'],
      ['2026-11-30', '2026-12-06'],
    ]);
    expect(weeks.every((s) => s.days.length === 7)).toBe(true);
    expect(weeks[0].days.map((d) => d.inMonth)).toEqual([false, false, false, false, false, false, true]);
    expect(weeks[5].days.map((d) => d.inMonth)).toEqual([true, false, false, false, false, false, false]);
    expect(weeks[0].days.map((d) => d.dayNumber)).toEqual([26, 27, 28, 29, 30, 31, 1]);
  });

  it('un mes que empieza en lunes no abre con una semana de más', () => {
    const { weeks } = calendarMonth(activity, '2026-06-10', WEDNESDAY, dayPeriod('2026-06-10'));
    expect(weeks[0].monday).toBe('2026-06-01');
  });

  it('cada día dice sus salidas, sus viajeros y su nivel', () => {
    expect(day('2026-11-05')).toMatchObject({ departures: 2, travelers: 12, level: 2 });
    expect(day('2026-11-09')).toMatchObject({ departures: 1, travelers: 24, level: 3 });
    expect(day('2026-11-01')).toMatchObject({ departures: 1, travelers: 0, level: 0 });
    expect(day('2026-11-06')).toMatchObject({ departures: 0, travelers: 0, level: 0 });
  });

  it('marca el día de hoy y nada más', () => {
    const marked = month().weeks.flatMap((s) => s.days).filter((d) => d.today);
    expect(marked.map((d) => d.date)).toEqual([TODAY_ISO]);
  });

  it('el total de la semana suma los siete días, también los de otro mes', () => {
    const { weeks } = month();
    expect(weeks.map((s) => [s.departures, s.travelers])).toEqual([
      [1, 0], // 26-oct a 1-nov: la salida sin reservas del domingo
      [2, 12],
      [2, 36],
      [0, 0],
      [0, 0],
      [0, 0],
    ]);
  });

  it('el texto de cada día y de cada semana, para el lector de pantalla', () => {
    expect(day('2026-11-05').label).toBe('Jueves 5 de noviembre: 2 salidas, 12 viajeros');
    expect(day('2026-11-09').label).toBe('Lunes 9 de noviembre: 1 salida, 24 viajeros');
    expect(day('2026-11-01').label).toBe('Domingo 1 de noviembre: 1 salida, 0 viajeros');
    expect(day('2026-11-06').label).toBe('Viernes 6 de noviembre: sin salidas');
    expect(day(TODAY_ISO).label).toBe('Miércoles 11 de noviembre, hoy: sin salidas');
    const [first, second, , fourth] = month().weeks;
    expect(first.label).toBe('Semana del 26 de octubre al 1 de noviembre: 1 salida, 0 viajeros');
    expect(second.label).toBe('Semana del 2 al 8 de noviembre: 2 salidas, 12 viajeros');
    expect(fourth.label).toBe('Semana del 16 al 22 de noviembre: sin salidas');
  });

  it('con un rango elegido marca los días de dentro y deja como extremos el primero y el último', () => {
    const range = rangePeriod('2026-11-05', '2026-11-07');
    expect(['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08'].map((f) => [day(f, range).selected, day(f, range).edge])).toEqual([
      [false, false],
      [true, true],
      [true, false],
      [true, true],
      [false, false],
    ]);
  });

  it('un solo día elegido es extremo de sí mismo', () => {
    const one = dayPeriod('2026-11-05');
    expect(day('2026-11-05', one)).toMatchObject({ selected: true, edge: true });
    expect(day('2026-11-06', one)).toMatchObject({ selected: false, edge: false });
  });

  it('solo la semana elegida entera queda marcada como semana', () => {
    const week = weekPeriod('2026-11-10');
    expect(month(week).weeks.map((s) => s.selected)).toEqual([false, false, true, false, false, false]);
    // Un rango que casualmente cubre lunes a domingo no es «una semana» elegida… pero sí el mismo período.
    expect(month(dayPeriod('2026-11-10')).weeks.some((s) => s.selected)).toBe(false);
    expect(month(presetPeriod('thisMonth', WEDNESDAY)).weeks.some((s) => s.selected)).toBe(false);
  });
});

describe('moverFoco', () => {
  it.each([
    ['ArrowRight', '2026-11-12'],
    ['ArrowLeft', '2026-11-10'],
    ['ArrowDown', '2026-11-18'],
    ['ArrowUp', '2026-11-04'],
    ['Home', '2026-11-09'],
    ['End', '2026-11-15'],
    ['PageDown', '2026-12-11'],
    ['PageUp', '2026-10-11'],
  ])('%s desde el miércoles 11 va a %s', (key, expected) => {
    expect(moveFocus('2026-11-11', key)).toBe(expected);
  });

  it('cruza de mes y de año con las flechas', () => {
    expect(moveFocus('2026-11-30', 'ArrowRight')).toBe('2026-12-01');
    expect(moveFocus('2026-11-01', 'ArrowLeft')).toBe('2026-10-31');
    expect(moveFocus('2026-12-31', 'ArrowRight')).toBe('2027-01-01');
  });

  it('Inicio y Fin son el lunes y el domingo de esa semana, aunque sea de otro mes', () => {
    expect(moveFocus('2026-11-01', 'Home')).toBe('2026-10-26');
    expect(moveFocus('2026-11-01', 'End')).toBe('2026-11-01');
  });

  it('PageUp y PageDown desde un 31 caen en el último día del otro mes', () => {
    expect(moveFocus('2026-01-31', 'PageDown')).toBe('2026-02-28');
    expect(moveFocus('2026-03-31', 'PageUp')).toBe('2026-02-28');
  });

  it('otras teclas no mueven nada', () => {
    expect(moveFocus('2026-11-11', 'Tab')).toBeNull();
    expect(moveFocus('2026-11-11', 'Enter')).toBeNull();
    expect(moveFocus('2026-11-11', 'a')).toBeNull();
  });
});

describe('elegirDia', () => {
  it('sin modo rango, un día es un período de un día', () => {
    expect(pickDay(false, null, '2026-11-05')).toEqual({ period: dayPeriod('2026-11-05'), anchor: null });
  });

  it('con modo rango, el primer día queda de ancla y el segundo cierra el rango', () => {
    expect(pickDay(true, null, '2026-11-12')).toEqual({ period: null, anchor: '2026-11-12' });
    expect(pickDay(true, '2026-11-12', '2026-11-05')).toEqual({ period: rangePeriod('2026-11-05', '2026-11-12'), anchor: null });
  });

  it('con modo rango, tocar dos veces el mismo día es un día', () => {
    expect(pickDay(true, '2026-11-05', '2026-11-05')).toEqual({ period: dayPeriod('2026-11-05'), anchor: null });
  });
});

describe('estadoCalendario', () => {
  const p = presetPeriod('thisWeek', WEDNESDAY);

  it('sin nada especial: el período elegido y cuántas salidas y viajeros tiene', () => {
    expect(calendarStatus({ rangeMode: false, anchor: null, period: rangePeriod('2026-11-05', '2026-11-12'), activity, today: WEDNESDAY })).toEqual({
      title: '5–12 nov',
      text: '4 salidas · 48 viajeros',
    });
    expect(calendarStatus({ rangeMode: false, anchor: null, period: p, activity, today: WEDNESDAY })).toEqual({
      title: 'Esta semana · 9–15 nov',
      text: '2 salidas · 36 viajeros',
    });
  });

  it('singular y ceros', () => {
    expect(calendarStatus({ rangeMode: false, anchor: null, period: dayPeriod('2026-11-09'), activity, today: WEDNESDAY }).text).toBe('1 salida · 24 viajeros');
    expect(calendarStatus({ rangeMode: false, anchor: null, period: dayPeriod('2026-11-20'), activity, today: WEDNESDAY }).text).toBe('0 salidas · 0 viajeros');
  });

  it('eligiendo un rango dice qué falta', () => {
    expect(calendarStatus({ rangeMode: true, anchor: null, period: p, activity, today: WEDNESDAY })).toEqual({
      title: null,
      text: 'Elige el primer día del rango.',
    });
    expect(calendarStatus({ rangeMode: true, anchor: '2026-11-09', period: p, activity, today: WEDNESDAY })).toEqual({
      title: null,
      text: 'Primer día: lun 9 nov. Elige el último día del rango.',
    });
  });
});
