import { ExperienceCategory, localDate, Plan, PlanDate, PlanStatus, utcDate } from '@/core';
import {
  confirmDateLabel,
  dateGroups,
  dateOption,
  dateSpotsLabel,
  FEW_SPOTS,
  longDateLabel,
  spotsTone,
} from '@/features/plan/model/date-options';

/**
 * Opciones de «Elige la fecha» (`FinalPlan`): salidas agrupadas por mes, etiquetas de cupos
 * («22 cupos», «Últimos 8 cupos», «Agotado»), la caja día/mes, el texto largo y la etiqueta del
 * botón. Las salidas que ya partieron (hora de Bogotá) no se ofrecen; las agotadas sí, sin poder
 * elegirse. Reloj fijo: jueves 26 de noviembre de 2026, 12:00 en Bogotá.
 */

const THURSDAY = utcDate(2026, 11, 26, 17);

const departure = (id: string, month: number, day: number, spots: number) =>
  new PlanDate({ id, planId: 'p', date: localDate(2026, month, day), totalSpots: 30, availableSpots: spots });

const planWith = (dates: PlanDate[]) =>
  new Plan({
    id: 'p',
    agencyId: 'ag',
    title: 'Fin de semana en Guatapé — 2 días',
    destination: 'Guatapé',
    category: ExperienceCategory.relax,
    priceCop: 475000,
    status: PlanStatus.published,
    departureMinutes: 7 * 60,
    dates,
  });

// Las cuatro salidas del mockup, desordenadas, más una agotada en diciembre.
const MOCKUP_DATES = [
  departure('dec-08', 12, 8, 8),
  departure('nov-29', 11, 29, 22),
  departure('dec-05', 12, 5, 24),
  departure('dec-02', 12, 2, 23),
  departure('dec-12', 12, 12, 0),
];

describe('cupos de una salida', () => {
  test.each([
    [22, '22 cupos', 'available'],
    [9, '9 cupos', 'available'],
    [8, 'Últimos 8 cupos', 'fewSpots'],
    [2, 'Últimos 2 cupos', 'fewSpots'],
    [1, 'Último cupo', 'fewSpots'],
    [0, 'Agotado', 'soldOut'],
  ] as const)('%i → «%s» (%s)', (spots, label, tone) => {
    expect(dateSpotsLabel(spots)).toBe(label);
    expect(spotsTone(spots)).toBe(tone);
  });

  test('«Últimos N cupos» desde 8 hacia abajo (el umbral del mockup)', () => {
    expect(FEW_SPOTS).toBe(8);
  });
});

describe('textos de una fecha', () => {
  test('larga con el día de la semana en mayúscula y sin año', () => {
    expect(longDateLabel(localDate(2026, 11, 29))).toBe('Domingo 29 de noviembre');
    expect(longDateLabel(localDate(2026, 12, 2))).toBe('Miércoles 2 de diciembre');
  });

  test('la opción trae la caja (mes, día de la semana y número), el texto largo y los cupos', () => {
    expect(dateOption(departure('nov-29', 11, 29, 22))).toMatchObject({
      month: 'NOV',
      weekday: 'DOM',
      day: 29,
      longLabel: 'Domingo 29 de noviembre',
      spotsLabel: '22 cupos',
      tone: 'available',
      selectable: true,
    });
    expect(dateOption(departure('dec-05', 12, 5, 0))).toMatchObject({
      month: 'DIC',
      weekday: 'SÁB',
      spotsLabel: 'Agotado',
      tone: 'soldOut',
      selectable: false,
    });
  });
});

describe('agrupado por mes', () => {
  test('meses en orden con su etiqueta y las salidas de la más cercana a la más lejana', () => {
    const groups = dateGroups(planWith(MOCKUP_DATES), THURSDAY);

    expect(groups.map((g) => g.label)).toEqual(['Noviembre 2026', 'Diciembre 2026']);
    expect(groups.map((g) => g.options.map((o) => o.date.id))).toEqual([
      ['nov-29'],
      ['dec-02', 'dec-05', 'dec-08', 'dec-12'],
    ]);
    expect(new Set(groups.map((g) => g.key)).size).toBe(2);
  });

  test('las agotadas se muestran pero no se pueden elegir; «Últimos N cupos» marca las que quedan pocas', () => {
    const december = dateGroups(planWith(MOCKUP_DATES), THURSDAY)[1]!.options;

    expect(december.map((o) => [o.spotsLabel, o.selectable])).toEqual([
      ['23 cupos', true],
      ['24 cupos', true],
      ['Últimos 8 cupos', true],
      ['Agotado', false],
    ]);
  });

  test('las salidas que ya partieron quedan fuera (hora de Bogotá, no la del teléfono)', () => {
    // Domingo 29, 08:00 en Bogotá: la salida de las 07:00 de hoy ya partió.
    const sundayMorning = utcDate(2026, 11, 29, 13);
    const groups = dateGroups(planWith(MOCKUP_DATES), sundayMorning);

    expect(groups.map((g) => g.label)).toEqual(['Diciembre 2026']);
    // A las 06:59 todavía se ofrece.
    expect(dateGroups(planWith(MOCKUP_DATES), utcDate(2026, 11, 29, 11, 59))[0]!.options[0]!.date.id).toBe('nov-29');
  });

  test('una salida que la agencia canceló no se lista, ni siquiera sin poder elegirse (T5): recuperó sus cupos', () => {
    const cancelled = new PlanDate({
      id: 'dec-03',
      planId: 'p',
      date: localDate(2026, 12, 3),
      totalSpots: 30,
      availableSpots: 30,
      cancelledAt: utcDate(2026, 11, 25, 15),
      cancellationReason: 'Cierre de la vía por derrumbe',
    });
    const groups = dateGroups(planWith([...MOCKUP_DATES, cancelled]), THURSDAY);

    expect(groups.flatMap((g) => g.options.map((o) => o.date.id))).not.toContain('dec-03');
    expect(groups.map((g) => g.options.map((o) => o.date.id))).toEqual([
      ['nov-29'],
      ['dec-02', 'dec-05', 'dec-08', 'dec-12'],
    ]);
    // Un mes cuya única salida se canceló no deja un grupo vacío.
    const onlyCancelled = new PlanDate({ ...cancelled, id: 'jan', date: localDate(2027, 1, 9) });
    expect(dateGroups(planWith([onlyCancelled]), THURSDAY)).toEqual([]);
  });

  test('con cambio de año, el mes lleva su año', () => {
    const groups = dateGroups(planWith([departure('dec', 12, 30, 5), new PlanDate({ id: 'jan', planId: 'p', date: localDate(2027, 1, 3), totalSpots: 10, availableSpots: 10 })]), THURSDAY);
    expect(groups.map((g) => g.label)).toEqual(['Diciembre 2026', 'Enero 2027']);
  });

  test('sin salidas no hay grupos', () => {
    expect(dateGroups(planWith([]), THURSDAY)).toEqual([]);
  });
});

describe('etiqueta del botón de la hoja', () => {
  const sunday = departure('nov-29', 11, 29, 22);
  const wednesday = departure('dec-02', 12, 2, 23);

  test('la misma fecha: «Mantener esta fecha»', () => {
    expect(confirmDateLabel(sunday, sunday)).toBe('Mantener esta fecha');
  });

  test('otra fecha: «Elegir» + la fecha larga en minúscula', () => {
    expect(confirmDateLabel(wednesday, sunday)).toBe('Elegir miércoles 2 de diciembre');
  });

  test('sin fecha pendiente: «Mantener esta fecha»', () => {
    expect(confirmDateLabel(null, sunday)).toBe('Mantener esta fecha');
  });
});
