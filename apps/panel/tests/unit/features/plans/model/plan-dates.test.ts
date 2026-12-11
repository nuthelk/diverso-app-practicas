import { describe, expect, it } from 'vitest';
import {
  BULK_MAX_DATES,
  bulkHeadline,
  bulkPreview,
  bulkSkippedText,
  canDeleteDate,
  canEditSpots,
  dateSchedule,
  dateStatus,
  dateTile,
  DATE_STATUS_LABELS,
  groupByMonth,
  MAX_SPOTS,
  MIN_SPOTS,
  monthSummary,
  reservedPercent,
  reservedSeats,
  scheduleSummary,
  spotsLimits,
  spotsProblem,
  stepSpots,
  WEEKDAYS,
} from '@/features/plans/model/plan-dates';
import { canCancelDeparture } from '@/features/plans/model/plan';
import { plan, planDate } from '@tests/fixtures';

/** 3-dic-2026 al mediodía en Bogotá; las salidas son a las 06:00. */
const NOW = new Date('2026-12-03T17:00:00Z');
const p = plan('Guatapé', []);
const cancelled = { cancelada_at: '2026-11-30T15:00:00+00:00', motivo_cancelacion: 'El río está crecido y no es seguro.' };

describe('estado de una fecha', () => {
  it('sin reservas es «Libre»; con algunas, «Con reservas»; sin cupos libres, «Llena»', () => {
    expect(dateStatus(p, planDate({ fecha: '2026-12-10', cupo_total: 10, cupo_disponible: 10 }), NOW)).toBe('free');
    expect(dateStatus(p, planDate({ fecha: '2026-12-10', cupo_total: 10, cupo_disponible: 4 }), NOW)).toBe('booked');
    expect(dateStatus(p, planDate({ fecha: '2026-12-10', cupo_total: 10, cupo_disponible: 0 }), NOW)).toBe('full');
  });

  it('cancelada gana sobre todo, también si ya pasó; una que ya salió es «Pasada»', () => {
    expect(dateStatus(p, planDate({ fecha: '2026-12-10', ...cancelled }), NOW)).toBe('cancelled');
    expect(dateStatus(p, planDate({ fecha: '2026-11-10', ...cancelled }), NOW)).toBe('cancelled');
    expect(dateStatus(p, planDate({ fecha: '2026-11-10', cupo_total: 10, cupo_disponible: 0 }), NOW)).toBe('past');
    // Hoy a las 06:00 ya salió (son las 12:00 en Bogotá).
    expect(dateStatus(p, planDate({ fecha: '2026-12-03' }), NOW)).toBe('past');
  });

  it('cada estado tiene su etiqueta en español', () => {
    expect(DATE_STATUS_LABELS).toEqual({
      free: 'Libre',
      booked: 'Con reservas',
      full: 'Llena',
      cancelled: 'Cancelada',
      past: 'Pasada',
    });
  });

  it('solo se elimina una fecha libre; con reservas o llena se cancela (nunca las dos acciones)', () => {
    const cases = [
      planDate({ fecha: '2026-12-10', cupo_total: 10, cupo_disponible: 10 }),
      planDate({ fecha: '2026-12-10', cupo_total: 10, cupo_disponible: 4 }),
      planDate({ fecha: '2026-12-10', cupo_total: 10, cupo_disponible: 0 }),
      planDate({ fecha: '2026-12-10', ...cancelled }),
      planDate({ fecha: '2026-11-10', cupo_total: 10, cupo_disponible: 10 }),
    ];
    expect(cases.map((d) => [canDeleteDate(p, d, NOW), canCancelDeparture(p, d, NOW)])).toEqual([
      [true, false],
      [false, true],
      [false, true],
      [false, false],
      [false, false],
    ]);
  });

  it('cupos reservados y su porcentaje para la barra (sin pasar de 0 a 100)', () => {
    expect(reservedSeats(planDate({ fecha: '2026-12-10', cupo_total: 16, cupo_disponible: 12 }))).toBe(4);
    expect(reservedPercent(planDate({ fecha: '2026-12-10', cupo_total: 16, cupo_disponible: 12 }))).toBe(25);
    expect(reservedPercent(planDate({ fecha: '2026-12-10', cupo_total: 12, cupo_disponible: 0 }))).toBe(100);
    expect(reservedPercent(planDate({ fecha: '2026-12-10', cupo_total: 8, cupo_disponible: 8 }))).toBe(0);
    expect(reservedSeats(planDate({ fecha: '2026-12-10', cupo_total: 8, cupo_disponible: 9 }))).toBe(0);
  });

  it('la ficha de la fecha: día de la semana corto (sin punto) y número del día', () => {
    expect(dateTile('2026-12-08')).toEqual({ weekday: 'mar', day: '8' });
    expect(dateTile('2027-01-16')).toEqual({ weekday: 'sáb', day: '16' });
  });
});

describe('fechas próximas y pasadas, por meses', () => {
  const dates = [
    planDate({ id: 'feb', fecha: '2027-02-03', cupo_total: 21, cupo_disponible: 21 }),
    planDate({ id: 'dic-8', fecha: '2026-12-08', cupo_total: 16, cupo_disponible: 12 }),
    planDate({ id: 'nov', fecha: '2026-11-20', cupo_total: 8, cupo_disponible: 0 }),
    planDate({ id: 'ene', fecha: '2027-01-16', cupo_total: 12, cupo_disponible: 0 }),
    planDate({ id: 'dic-17', fecha: '2026-12-17', cupo_total: 14, cupo_disponible: 14, ...cancelled }),
    planDate({ id: 'oct', fecha: '2026-10-02', cupo_total: 8, cupo_disponible: 3 }),
    planDate({ id: 'dic-1', fecha: '2026-12-01', cupo_total: 8, cupo_disponible: 3 }),
  ];

  it('las próximas van de la más cercana a la más lejana; las pasadas, de la más reciente a la más vieja', () => {
    const { upcoming, past } = dateSchedule({ ...p, plan_dates: dates }, NOW);
    expect(upcoming.map((d) => d.id)).toEqual(['dic-8', 'dic-17', 'ene', 'feb']);
    expect(past.map((d) => d.id)).toEqual(['dic-1', 'nov', 'oct']);
  });

  it('agrupa por mes en el orden recibido, con el nombre del mes y el año', () => {
    const { upcoming, past } = dateSchedule({ ...p, plan_dates: dates }, NOW);
    expect(groupByMonth(upcoming).map((g) => [g.key, g.label, g.dates.map((d) => d.id)])).toEqual([
      ['2026-12', 'Diciembre 2026', ['dic-8', 'dic-17']],
      ['2027-01', 'Enero 2027', ['ene']],
      ['2027-02', 'Febrero 2027', ['feb']],
    ]);
    expect(groupByMonth(past).map((g) => g.label)).toEqual(['Diciembre 2026', 'Noviembre 2026', 'Octubre 2026']);
    expect(groupByMonth([])).toEqual([]);
  });

  it('el resumen del mes cuenta las salidas (también las canceladas) y los cupos libres de las que siguen en pie', () => {
    expect(monthSummary([dates[1], dates[4]])).toBe('2 salidas · 12 cupos libres');
    expect(monthSummary([planDate({ fecha: '2027-01-16', cupo_total: 12, cupo_disponible: 1 })])).toBe('1 salida · 1 cupo libre');
    expect(monthSummary([dates[2], dates[5]], { seats: false })).toBe('2 salidas');
  });

  it('el resumen de las próximas: activas, canceladas (si hay) y cupos libres', () => {
    const { upcoming } = dateSchedule({ ...p, plan_dates: dates }, NOW);
    expect(scheduleSummary(upcoming)).toBe('3 salidas activas · 1 cancelada · 33 cupos libres');
    expect(scheduleSummary([dates[0]])).toBe('1 salida activa · 21 cupos libres');
    expect(scheduleSummary([dates[4], { ...dates[4], id: 'x' }])).toBe('0 salidas activas · 2 canceladas · 0 cupos libres');
    expect(scheduleSummary([])).toBe('Sin salidas próximas');
  });
});

describe('cupo (el paso de − / +)', () => {
  it('suma y resta de a uno sin salir de 1 a 40; vacío arranca desde el mínimo', () => {
    expect([MIN_SPOTS, MAX_SPOTS]).toEqual([1, 40]);
    expect(stepSpots(12, 1)).toBe(13);
    expect(stepSpots(12, -1)).toBe(11);
    expect(stepSpots(1, -1)).toBe(1);
    expect(stepSpots(40, 1)).toBe(40);
    expect(stepSpots(null, 1)).toBe(1);
    expect(stepSpots(99, -1)).toBe(40);
  });
});

describe('cupo de una fecha existente', () => {
  it('no baja de las personas ya reservadas ni de 1, y sube hasta 40', () => {
    expect(spotsLimits(planDate({ fecha: '2026-12-10', cupo_total: 12, cupo_disponible: 5 }))).toEqual({ min: 7, max: 40 });
    expect(spotsLimits(planDate({ fecha: '2026-12-10', cupo_total: 12, cupo_disponible: 12 }))).toEqual({ min: 1, max: 40 });
    expect(spotsLimits(planDate({ fecha: '2026-12-10', cupo_total: 8, cupo_disponible: 0 }))).toEqual({ min: 8, max: 40 });
  });

  it('una fecha que ya tiene más de 40 cupos no se obliga a bajar: su tope es el que tiene', () => {
    expect(spotsLimits(planDate({ fecha: '2026-12-10', cupo_total: 55, cupo_disponible: 50 })).max).toBe(55);
  });

  it('solo se edita el cupo de una salida próxima y en pie (libre, con reservas o llena)', () => {
    expect(canEditSpots(p, planDate({ fecha: '2026-12-10', cupo_total: 10, cupo_disponible: 10 }), NOW)).toBe(true);
    expect(canEditSpots(p, planDate({ fecha: '2026-12-10', cupo_total: 10, cupo_disponible: 4 }), NOW)).toBe(true);
    expect(canEditSpots(p, planDate({ fecha: '2026-12-10', cupo_total: 10, cupo_disponible: 0 }), NOW)).toBe(true);
    expect(canEditSpots(p, planDate({ fecha: '2026-12-10', ...cancelled }), NOW)).toBe(false);
    expect(canEditSpots(p, planDate({ fecha: '2026-11-10' }), NOW)).toBe(false);
  });
});

describe('validar el cupo escrito de una fecha existente', () => {
  const booked = planDate({ fecha: '2026-12-10', cupo_total: 12, cupo_disponible: 5 }); // 7 reservados

  it('un entero dentro de sus límites no tiene problema', () => {
    expect(spotsProblem(booked, 7)).toBeNull();
    expect(spotsProblem(booked, 40)).toBeNull();
  });

  it('vacío, con decimales o fuera de los límites dice entre qué números va', () => {
    const message = 'El cupo va de 7 a 40 (ya hay 7 reservados).';
    expect(spotsProblem(booked, null)).toBe(message);
    expect(spotsProblem(booked, 6)).toBe(message);
    expect(spotsProblem(booked, 41)).toBe(message);
    expect(spotsProblem(booked, 8.5)).toBe(message);
  });

  it('sin reservas no menciona reservados', () => {
    expect(spotsProblem(planDate({ fecha: '2026-12-10', cupo_total: 12, cupo_disponible: 12 }), 0)).toBe('El cupo va de 1 a 40.');
  });
});

describe('agregar varias fechas', () => {
  const TODAY = '2027-02-01';
  const fridaysAndSaturdays = { from: '2027-02-12', to: '2027-03-12', weekdays: [5, 6], spots: 16 };

  it('los chips van de lunes a domingo (L M M J V S D) con el número de día de la semana de JavaScript', () => {
    expect(WEEKDAYS.map((w) => w.short).join(' ')).toBe('L M M J V S D');
    expect(WEEKDAYS.map((w) => w.day)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(WEEKDAYS.map((w) => w.name)).toEqual(['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']);
  });

  it('genera los días elegidos entre «Desde» y «Hasta» (ambos incluidos), en orden', () => {
    const preview = bulkPreview(fridaysAndSaturdays, [], TODAY);
    expect(preview.problem).toBeNull();
    expect(preview.skipped).toEqual([]);
    expect(preview.dates).toEqual([
      '2027-02-12',
      '2027-02-13',
      '2027-02-19',
      '2027-02-20',
      '2027-02-26',
      '2027-02-27',
      '2027-03-05',
      '2027-03-06',
      '2027-03-12',
    ]);
  });

  it('omite las fechas que el plan ya tiene (aunque estén canceladas: la base no deja repetir el día)', () => {
    const preview = bulkPreview(fridaysAndSaturdays, ['2027-02-13', '2027-03-05', '2027-04-01'], TODAY);
    expect(preview.dates).toHaveLength(7);
    expect(preview.dates).not.toContain('2027-02-13');
    expect(preview.skipped).toEqual(['2027-02-13', '2027-03-05']);
  });

  it('no agrega días que ya pasaron: empieza hoy aunque «Desde» sea antes', () => {
    const preview = bulkPreview({ ...fridaysAndSaturdays, from: '2027-01-01', to: '2027-02-06' }, [], '2027-02-05');
    expect(preview.dates).toEqual(['2027-02-05', '2027-02-06']);
  });

  it('cruza fin de mes y de año sin saltarse días', () => {
    const everyDay = [0, 1, 2, 3, 4, 5, 6];
    const preview = bulkPreview({ from: '2026-12-30', to: '2027-01-02', weekdays: everyDay, spots: 8 }, [], '2026-12-01');
    expect(preview.dates).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it.each([
    ['sin «Desde»', { from: '' }, 'Elige las fechas «Desde» y «Hasta».'],
    ['sin «Hasta»', { to: '' }, 'Elige las fechas «Desde» y «Hasta».'],
    ['«Hasta» antes de «Desde»', { from: '2027-03-12', to: '2027-02-12' }, '«Hasta» no puede ser antes de «Desde».'],
    ['un rango que ya pasó', { from: '2027-01-01', to: '2027-01-31' }, 'Elige fechas desde hoy en adelante.'],
    ['ningún día de la semana', { weekdays: [] }, 'Elige al menos un día de la semana.'],
    ['sin cupo', { spots: null }, `El cupo de cada salida va de ${MIN_SPOTS} a ${MAX_SPOTS}.`],
    ['un cupo de más', { spots: 41 }, `El cupo de cada salida va de ${MIN_SPOTS} a ${MAX_SPOTS}.`],
    ['ningún día elegido en el rango', { from: '2027-02-15', to: '2027-02-18' }, 'No hay fechas con esos días en el rango.'],
  ])('%s: dice qué falta y no agrega nada', (_name, change, problem) => {
    const preview = bulkPreview({ ...fridaysAndSaturdays, ...change }, [], TODAY);
    expect(preview.problem).toBe(problem);
    expect(preview.dates).toEqual([]);
  });

  it('si todas ya existen lo dice y muestra cuáles se omiten', () => {
    const preview = bulkPreview({ ...fridaysAndSaturdays, to: '2027-02-13' }, ['2027-02-12', '2027-02-13'], TODAY);
    expect(preview.problem).toBe('Todas esas fechas ya existen en el plan.');
    expect(preview.dates).toEqual([]);
    expect(preview.skipped).toEqual(['2027-02-12', '2027-02-13']);
  });

  it(`tiene un tope de ${BULK_MAX_DATES} salidas por vez (y no recorre rangos sin fin)`, () => {
    const everyDay = [0, 1, 2, 3, 4, 5, 6];
    const exact = bulkPreview({ from: '2027-02-01', to: '2027-04-01', weekdays: everyDay, spots: 8 }, [], TODAY);
    expect(exact.dates).toHaveLength(60);
    expect(exact.problem).toBeNull();

    const over = bulkPreview({ from: '2027-02-01', to: '2027-04-02', weekdays: everyDay, spots: 8 }, [], TODAY);
    expect(over.problem).toBe(`Son más de ${BULK_MAX_DATES} salidas: acorta el rango o elige menos días.`);
    expect(over.dates).toEqual([]);

    const endless = bulkPreview({ from: '2027-02-01', to: '9999-12-31', weekdays: [3], spots: 8 }, [], TODAY);
    expect(endless.problem).toBe(`Son más de ${BULK_MAX_DATES} salidas: acorta el rango o elige menos días.`);
  });

  it('el titular de la vista previa y el aviso de las omitidas', () => {
    expect(bulkHeadline(9, 16)).toBe('Se agregarán 9 salidas de 16 cupos cada una.');
    expect(bulkHeadline(1, 1)).toBe('Se agregará 1 salida de 1 cupo.');
    expect(bulkSkippedText([])).toBeNull();
    expect(bulkSkippedText(['2027-02-13'])).toBe('Se omite 1 fecha que ya existe: sáb, 13 de feb.');
    expect(bulkSkippedText(['2027-02-13', '2027-03-05'])).toBe('Se omiten 2 fechas que ya existen: sáb, 13 de feb y vie, 5 de mar.');
  });
});
