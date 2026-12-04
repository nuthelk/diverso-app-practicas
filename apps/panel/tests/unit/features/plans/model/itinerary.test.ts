import { describe, expect, it } from 'vitest';
import {
  OUT_OF_PLAN_DAY_MESSAGE,
  addStep,
  addStepOnDay,
  dayOptions,
  groupByDay,
  isSorted,
  itineraryBlockedReason,
  itineraryDayCount,
  itineraryIssues,
  normalizeTime,
  parseStoredTime,
  sortSteps,
  stepError,
  stepFieldId,
  stepFromStored,
  stepWarnings,
  withTime,
  type ItineraryStep,
} from '@/features/plans/model/itinerary';

/** Un paso con clave fija (la clave solo sirve para la interfaz). */
const step = (key: string, day: number, time: string, activity = 'Actividad', extra: Partial<ItineraryStep> = {}): ItineraryStep => ({
  key,
  day,
  time,
  activity,
  ...extra,
});

describe('normalizeTime · la hora de un paso (HH:MM, 24 h)', () => {
  it.each([
    ['07:30', '07:30'],
    ['7:30', '07:30'],
    [' 18:05 ', '18:05'],
    ['00:00', '00:00'],
    ['23:59', '23:59'],
    ['06:00:00', '06:00'],
  ])('«%s» → %s', (text, expected) => {
    expect(normalizeTime(text)).toBe(expected);
  });

  it.each(['', '8', '7', '24:00', '12:60', '7.30', '7:30 am', 'mañana', '1230'])('«%s» no es una hora', (text) => {
    expect(normalizeTime(text)).toBeNull();
  });
});

describe('parseStoredTime · la hora guardada (también la vieja con el día adentro)', () => {
  it.each([
    ['Día 1 - 07:30', 1, '07:30'],
    ['Día 2 - 06:30', 2, '06:30'],
    ['dia 3 - 7:30', 3, '07:30'],
    ['DÍA 2 – 14:00', 2, '14:00'],
    ['Dia 4 — 09:15', 4, '09:15'],
    ['Día 2 07:00', 2, '07:00'],
    ['  día   10  -  18:00 ', 10, '18:00'],
  ])('«%s» → día %s a las %s', (text, day, time) => {
    expect(parseStoredTime(text)).toEqual({ day, time });
  });

  it('sin día: solo la hora', () => {
    expect(parseStoredTime('07:30')).toEqual({ day: null, time: '07:30' });
  });

  it.each([
    ['8', null],
    ['Día 2', 2],
    ['Día 1 - mañana', 1],
    ['por la tarde', null],
  ])('«%s» no trae una hora legible (día %s)', (text, day) => {
    expect(parseStoredTime(text)).toEqual({ day, time: null });
  });
});

describe('stepFromStored · un paso leído de la base', () => {
  it('toma el día del campo `day` y la hora tal cual', () => {
    expect(stepFromStored({ day: 2, time: '07:30', activity: 'Salida' })).toMatchObject({
      day: 2,
      time: '07:30',
      activity: 'Salida',
    });
  });

  it('un paso viejo «Día N - HH:MM» se separa en día y hora', () => {
    const s = stepFromStored({ time: 'Día 2 - 06:30', activity: 'Amanecer' });
    expect(s).toMatchObject({ day: 2, time: '06:30', activity: 'Amanecer' });
    expect(s.unreadableTime).toBeUndefined();
  });

  it('sin día queda en el día 1', () => {
    expect(stepFromStored({ time: '07:00', activity: 'Salida' }).day).toBe(1);
  });

  it.each([0, -1, 1.5, '2', null])('un día inválido (%s) se ignora', (day) => {
    expect(stepFromStored({ day, time: 'Día 3 - 07:00', activity: 'x' }).day).toBe(3);
  });

  it('una hora que no se entiende queda vacía y recuerda el texto guardado', () => {
    const s = stepFromStored({ time: '8', activity: 'Desayuno' });
    expect(s).toMatchObject({ day: 1, time: '', activity: 'Desayuno', unreadableTime: '8' });
  });

  it('una hora guardada vacía es solo una hora que falta (no ilegible)', () => {
    const s = stepFromStored({ time: '', activity: 'Desayuno' });
    expect(s.time).toBe('');
    expect(s.unreadableTime).toBeUndefined();
  });

  it('cada paso recibe una clave propia', () => {
    const a = stepFromStored({ time: '07:00', activity: 'a' });
    const b = stepFromStored({ time: '07:00', activity: 'a' });
    expect(a.key).not.toBe(b.key);
  });

  it('tolera campos que faltan', () => {
    expect(stepFromStored({} as never)).toMatchObject({ day: 1, time: '', activity: '' });
  });
});

describe('itineraryDayCount · cuántos días tiene el plan', () => {
  it.each([
    ['1 día', 1],
    ['2 días', 2],
    ['2 días / 1 noche', 2],
    ['3 DIAS', 3],
    ['1.5 días', 2],
    ['4 horas', 1],
    ['36 horas', 1],
    ['90 minutos', 1],
    ['', 1],
    ['Medio día', 1],
  ])('«%s» → %s', (text, days) => {
    expect(itineraryDayCount(text)).toBe(days);
  });
});

describe('orden cronológico', () => {
  it('ordena por día y hora; las horas vacías van al final de su día y el orden es estable', () => {
    const steps = [step('a', 2, '06:30'), step('b', 1, ''), step('c', 1, '09:00'), step('d', 1, '07:00'), step('e', 1, '')];
    expect(sortSteps(steps).map((s) => s.key)).toEqual(['d', 'c', 'b', 'e', 'a']);
    expect(steps.map((s) => s.key)).toEqual(['a', 'b', 'c', 'd', 'e']); // no muta
  });

  it('isSorted dice si ya está en orden', () => {
    expect(isSorted([step('a', 1, '07:00'), step('b', 1, '08:00'), step('c', 2, '06:00')])).toBe(true);
    expect(isSorted([step('a', 1, '09:00'), step('b', 1, '08:00')])).toBe(false);
  });
});

describe('addStep · «Agregar paso»', () => {
  it('agrega un paso vacío al final, en el último día usado', () => {
    const { steps, key } = addStep([step('a', 1, '07:00'), step('b', 2, '08:00')], 3);
    expect(steps.map((s) => s.key)).toEqual(['a', 'b', key]);
    expect(steps[2]).toMatchObject({ day: 2, time: '', activity: '' });
  });

  it('sin pasos arranca en el día 1', () => {
    expect(addStep([], 3).steps[0].day).toBe(1);
  });

  it('acepta la clave del paso nuevo (para enfocarlo después)', () => {
    expect(addStep([], 1, 'new-key')).toMatchObject({ key: 'new-key', steps: [{ key: 'new-key' }] });
  });

  it('withTime pone la hora y quita el aviso de hora ilegible', () => {
    const fixed = withTime(step('a', 1, '', 'Desayuno', { unreadableTime: '8' }), '08:00');
    expect(fixed).toEqual({ key: 'a', day: 1, time: '08:00', activity: 'Desayuno' });
    expect(fixed).not.toHaveProperty('unreadableTime');
  });

  it('si el último día usado ya no existe, va al último día del plan', () => {
    const { steps, key } = addStep([step('a', 4, '07:00')], 2);
    expect(steps.find((s) => s.key === key)!.day).toBe(2);
  });
});

describe('dayOptions · los días que ofrece el selector de un paso', () => {
  it('del 1 al último día del plan', () => {
    expect(dayOptions(step('a', 1, '07:00'), 3)).toEqual([1, 2, 3]);
  });

  it('un paso en un día que el plan ya no tiene también ve su día (para poder sacarlo de ahí)', () => {
    expect(dayOptions(step('a', 4, '07:00'), 2)).toEqual([1, 2, 4]);
  });
});

describe('avisos y errores de cada paso', () => {
  it('un paso en un día que el plan ya no tiene lo avisa de inmediato', () => {
    expect(stepWarnings(step('a', 3, '07:00'), 2)).toEqual([OUT_OF_PLAN_DAY_MESSAGE]);
    expect(OUT_OF_PLAN_DAY_MESSAGE).toBe('Este paso está en un día que el plan ya no tiene.');
    expect(stepWarnings(step('a', 2, '07:00'), 2)).toEqual([]);
  });

  it('una hora guardada ilegible lo avisa de inmediato, con el texto guardado', () => {
    expect(stepWarnings(step('a', 1, '', 'Desayuno', { unreadableTime: '8' }), 1)).toEqual([
      'No pudimos leer la hora guardada («8»). Elige la hora de nuevo.',
    ]);
  });

  it.each([
    [step('a', 1, '', ''), { control: 'time', message: 'Completa la hora y la actividad del paso 2.' }],
    [step('a', 1, '', 'Salida'), { control: 'time', message: 'Elige la hora del paso 2.' }],
    [step('a', 1, '07:00', '   '), { control: 'activity', message: 'Escribe la actividad del paso 2.' }],
    [step('a', 1, '07:00', 'Salida'), null],
  ])('al guardar, un paso incompleto dice qué le falta (%#)', (s, expected) => {
    expect(stepError(s, 2)).toEqual(expected);
  });

  it('la hora ilegible no se repite como «falta la hora» (ya tiene su aviso), pero sí la actividad vacía', () => {
    expect(stepError(step('a', 1, '', 'Desayuno', { unreadableTime: '8' }), 1)).toBeNull();
    expect(stepError(step('a', 1, '', '', { unreadableTime: '8' }), 1)).toEqual({
      control: 'activity',
      message: 'Escribe la actividad del paso 1.',
    });
  });

  it('itineraryIssues lista cada paso incompleto en orden, con el campo al que lleva el resumen', () => {
    const steps = [step('a', 1, '07:00', 'Salida'), step('b', 1, '', 'Desayuno'), step('c', 2, '08:00', '')];
    expect(itineraryIssues(steps)).toEqual([
      { field: stepFieldId('b', 'time'), message: 'Elige la hora del paso 2.' },
      { field: stepFieldId('c', 'activity'), message: 'Escribe la actividad del paso 3.' },
    ]);
    expect(stepFieldId('b', 'time')).toBe('itinerary-b-time');
  });
});

describe('itineraryBlockedReason · por qué no se puede guardar todavía', () => {
  it('sin problemas: vacío', () => {
    expect(itineraryBlockedReason([step('a', 1, '07:00'), step('b', 2, '')], 2)).toBe('');
  });

  it('pasos en días que el plan ya no tiene', () => {
    expect(itineraryBlockedReason([step('a', 3, '07:00')], 2)).toBe('Hay pasos del itinerario en días que el plan ya no tiene.');
  });

  it('horas guardadas que no se pudieron leer', () => {
    expect(itineraryBlockedReason([step('a', 1, '', 'x', { unreadableTime: '8' })], 1)).toBe(
      'Elige de nuevo la hora de los pasos del itinerario que no pudimos leer.',
    );
  });

  it('las dos cosas a la vez se dicen juntas', () => {
    expect(itineraryBlockedReason([step('a', 3, '07:00'), step('b', 1, '', 'x', { unreadableTime: '8' })], 2)).toBe(
      'Hay pasos del itinerario en días que el plan ya no tiene. Elige de nuevo la hora de los pasos del itinerario que no pudimos leer.',
    );
  });
});

describe('groupByDay · los pasos bajo «Día 1», «Día 2»…', () => {
  it('agrupa por día en orden y numera los pasos de corrido', () => {
    const groups = groupByDay([step('a', 1, '07:00'), step('b', 1, '09:00'), step('c', 3, '06:00')]);
    expect(groups.map((g) => [g.day, g.steps.map((s) => [s.step.key, s.position])])).toEqual([
      [1, [['a', 1], ['b', 2]]],
      [3, [['c', 3]]],
    ]);
  });

  it('con los días del plan, cada día tiene su grupo aunque no tenga pasos (ahí se agrega su primer paso)', () => {
    const groups = groupByDay([step('a', 2, '07:00'), step('b', 2, '09:00')], 3);
    expect(groups.map((g) => [g.day, g.steps.map((s) => [s.step.key, s.position])])).toEqual([
      [1, []],
      [2, [['a', 1], ['b', 2]]],
      [3, []],
    ]);
  });

  it('un día que el plan ya no tiene solo aparece si tiene pasos (para poder sacarlos de ahí)', () => {
    const groups = groupByDay([step('a', 1, '07:00'), step('b', 4, '08:00')], 2);
    expect(groups.map((g) => [g.day, g.steps.length])).toEqual([
      [1, 1],
      [2, 0],
      [4, 1],
    ]);
  });
});

describe('addStepOnDay · «Paso en el día N»', () => {
  it('agrega un paso vacío al final de ese día, ordenado, con la clave pedida', () => {
    const steps = [step('a', 1, '07:00'), step('b', 2, '08:00'), step('c', 3, '06:00')];
    const next = addStepOnDay(steps, 2, 'new-key');
    expect(next.map((s) => [s.key, s.day])).toEqual([
      ['a', 1],
      ['b', 2],
      ['new-key', 2],
      ['c', 3],
    ]);
    expect(next[2]).toEqual({ key: 'new-key', day: 2, time: '', activity: '' });
  });

  it('en un día sin pasos queda como su primer paso', () => {
    expect(addStepOnDay([step('a', 1, '07:00')], 3, 'k').map((s) => [s.key, s.day])).toEqual([
      ['a', 1],
      ['k', 3],
    ]);
  });
});
