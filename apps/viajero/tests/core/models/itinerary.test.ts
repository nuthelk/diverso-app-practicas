import { ItineraryStep, itineraryDayLabel, itineraryDays, sortedItinerary } from '@/core';

/**
 * `plans.itinerario`: la forma nueva que escribe el panel (`{ dia, hora: 'HH:MM', actividad }`, sin
 * `dia` en los planes de un día) y la vieja del seed y los planes ya creados, con el día dentro de la
 * hora (`'Día 1 - 07:30'`). Para mostrarlo, los pasos van por (día, hora) y agrupados por día.
 */

const parse = (row: Record<string, unknown>) => {
  const step = ItineraryStep.fromMap(row);
  return { day: step.day, time: step.time, activity: step.activity };
};

const step = (time: string, activity: string, day: number | null = null) => new ItineraryStep({ day, time, activity });
const activities = (steps: readonly ItineraryStep[]) => steps.map((s) => s.activity);

describe('ItineraryStep.fromMap', () => {
  test('forma nueva: día, hora y actividad', () => {
    expect(parse({ dia: 2, hora: '07:30', actividad: 'Amanecer en el mirador' })).toEqual({
      day: 2,
      time: '07:30',
      activity: 'Amanecer en el mirador',
    });
  });

  test('forma nueva sin día (plan de un día): el día queda en null', () => {
    expect(parse({ hora: '06:00', actividad: 'Salida' })).toEqual({ day: null, time: '06:00', activity: 'Salida' });
  });

  test('un día que no es un entero ≥ 1 no cuenta', () => {
    expect(parse({ dia: 0, hora: '06:00', actividad: 'A' }).day).toBeNull();
    expect(parse({ dia: -1, hora: '06:00', actividad: 'A' }).day).toBeNull();
    expect(parse({ dia: 1.5, hora: '06:00', actividad: 'A' }).day).toBeNull();
    expect(parse({ dia: 'dos', hora: '06:00', actividad: 'A' }).day).toBeNull();
    expect(parse({ dia: null, hora: '06:00', actividad: 'A' }).day).toBeNull();
  });

  test('un día escrito como texto numérico se acepta', () => {
    expect(parse({ dia: '3', hora: '09:00', actividad: 'A' }).day).toBe(3);
  });

  test('forma vieja: «Día 1 - 07:30» → día 1 y la hora limpia', () => {
    expect(parse({ hora: 'Día 1 - 07:30', actividad: 'Salida' })).toEqual({ day: 1, time: '07:30', activity: 'Salida' });
  });

  test.each([
    ['Día 2 - 06:30', 2, '06:30'],
    ['Dia 2 - 06:30', 2, '06:30'],
    ['día 2 - 06:30', 2, '06:30'],
    ['DÍA 2 - 06:30', 2, '06:30'],
    ['DIA 2 - 06:30', 2, '06:30'],
    ['Día 2 – 06:30', 2, '06:30'],
    ['Día 2 — 06:30', 2, '06:30'],
    ['Día 2-06:30', 2, '06:30'],
    ['Día 2 06:30', 2, '06:30'],
    ['Día2 - 06:30', 2, '06:30'],
    ['  Día 2 -   06:30  ', 2, '06:30'],
    ['Día 2: 06:30', 2, '06:30'],
    ['Día 12 - 18:00', 12, '18:00'],
    ['Di\u0301a 3 - 10:00', 3, '10:00'],
  ])('forma vieja tolerante: %p → día %p, hora %p', (hora, day, time) => {
    expect(parse({ hora, actividad: 'A' })).toMatchObject({ day, time });
  });

  test('forma vieja con la hora sin cero adelante: «Día 1 - 7:30» → 07:30', () => {
    expect(parse({ hora: 'Día 1 - 7:30', actividad: 'A' })).toMatchObject({ day: 1, time: '07:30' });
    expect(parse({ hora: '7:05', actividad: 'A' })).toMatchObject({ day: null, time: '07:05' });
  });

  test('forma vieja solo con el día: la hora queda vacía', () => {
    expect(parse({ hora: 'Día 2', actividad: 'Regreso' })).toEqual({ day: 2, time: '', activity: 'Regreso' });
  });

  test('lo que viene tras el día y no es una hora se conserva tal cual', () => {
    expect(parse({ hora: 'Día 1 - Mañana', actividad: 'A' })).toMatchObject({ day: 1, time: 'Mañana' });
    expect(parse({ hora: 'Día 2 - 7:30 a. m.', actividad: 'A' })).toMatchObject({ day: 2, time: '7:30 a. m.' });
  });

  test('un texto que no es ni hora ni día se conserva tal cual (no se pierde)', () => {
    expect(parse({ hora: 'Al llegar', actividad: 'Almuerzo' })).toEqual({ day: null, time: 'Al llegar', activity: 'Almuerzo' });
    expect(parse({ hora: '25:00', actividad: 'A' })).toMatchObject({ day: null, time: '25:00' });
    expect(parse({ hora: 'Diario 08:00', actividad: 'A' })).toMatchObject({ day: null, time: 'Diario 08:00' });
    expect(parse({ hora: 'Día 0 - 08:00', actividad: 'A' })).toMatchObject({ day: null, time: 'Día 0 - 08:00' });
  });

  test('con `dia` y además el día en la hora, manda `dia` y la hora sale limpia', () => {
    expect(parse({ dia: 2, hora: 'Día 1 - 08:00', actividad: 'A' })).toMatchObject({ day: 2, time: '08:00' });
  });

  test('sin hora ni actividad: textos vacíos y sin día', () => {
    expect(parse({})).toEqual({ day: null, time: '', activity: '' });
  });

  test('el constructor sin día lo deja en null', () => {
    expect(new ItineraryStep({ time: '06:00', activity: 'Salida' }).day).toBeNull();
  });
});

describe('sortedItinerary', () => {
  test('ordena por día y hora', () => {
    const steps = [step('14:00', 'Regreso', 2), step('11:00', 'Almuerzo', 1), step('07:30', 'Salida', 1), step('06:30', 'Amanecer', 2)];
    expect(activities(sortedItinerary(steps))).toEqual(['Salida', 'Almuerzo', 'Amanecer', 'Regreso']);
  });

  test('un plan de un día se ordena por hora', () => {
    expect(activities(sortedItinerary([step('09:00', 'B'), step('06:00', 'A'), step('12:30', 'C')]))).toEqual(['A', 'B', 'C']);
  });

  test('ya en orden, no cambia nada', () => {
    const steps = [step('06:00', 'A'), step('09:00', 'B'), step('12:00', 'C')];
    expect(activities(sortedItinerary(steps))).toEqual(['A', 'B', 'C']);
  });

  test('a igual día y hora se respeta el orden original', () => {
    expect(activities(sortedItinerary([step('08:00', 'A'), step('08:00', 'B'), step('07:00', 'C')]))).toEqual(['C', 'A', 'B']);
  });

  test('un paso sin hora válida sigue al paso que lo precedía', () => {
    const steps = [step('10:00', 'A'), step('Al llegar', 'B'), step('08:00', 'C'), step('', 'D')];
    // B iba tras A y D tras C: se mueven con ellos y entre sí mantienen su orden.
    expect(activities(sortedItinerary(steps))).toEqual(['C', 'D', 'A', 'B']);
  });

  test('sin ninguna hora válida, el orden original', () => {
    expect(activities(sortedItinerary([step('Mañana', 'A'), step('Tarde', 'B'), step('', 'C')]))).toEqual(['A', 'B', 'C']);
  });

  test('un paso sin hora al comienzo de un día queda al comienzo de ese día', () => {
    const steps = [step('09:00', 'A', 1), step('Temprano', 'B', 2), step('08:00', 'C', 2)];
    expect(activities(sortedItinerary(steps))).toEqual(['A', 'B', 'C']);
  });

  test('un paso sin día sigue en el día del paso anterior', () => {
    const steps = [step('09:00', 'A', 2), step('10:00', 'B'), step('08:00', 'C', 1)];
    expect(activities(sortedItinerary(steps))).toEqual(['C', 'A', 'B']);
  });

  test('no cambia la lista original', () => {
    const steps = [step('09:00', 'B'), step('06:00', 'A')];
    sortedItinerary(steps);
    expect(activities(steps)).toEqual(['B', 'A']);
  });
});

describe('itineraryDays', () => {
  test('sin pasos, sin días', () => {
    expect(itineraryDays([])).toEqual([]);
  });

  test('un plan de un día: un solo grupo sin día, ordenado por hora', () => {
    const days = itineraryDays([step('09:00', 'B'), step('06:00', 'A')]);
    expect(days.map((d) => ({ day: d.day, steps: activities(d.steps) }))).toEqual([{ day: null, steps: ['A', 'B'] }]);
  });

  test('varios días: un grupo por día, en orden', () => {
    const days = itineraryDays([step('06:30', 'Amanecer', 2), step('07:30', 'Salida', 1), step('14:00', 'Regreso', 2), step('11:00', 'Almuerzo', 1)]);
    expect(days.map((d) => ({ day: d.day, steps: activities(d.steps) }))).toEqual([
      { day: 1, steps: ['Salida', 'Almuerzo'] },
      { day: 2, steps: ['Amanecer', 'Regreso'] },
    ]);
  });

  test('un plan con un solo día marcado también lleva su grupo con día', () => {
    const days = itineraryDays([step('07:00', 'A', 1), step('09:00', 'B', 1)]);
    expect(days.map((d) => d.day)).toEqual([1]);
  });

  test('pasos sin día antes del primer día marcado: un grupo sin día al comienzo (no se inventa el día)', () => {
    const days = itineraryDays([step('06:00', 'Encuentro'), step('08:00', 'Salida', 1), step('09:00', 'Regreso', 2)]);
    expect(days.map((d) => ({ day: d.day, steps: activities(d.steps) }))).toEqual([
      { day: null, steps: ['Encuentro'] },
      { day: 1, steps: ['Salida'] },
      { day: 2, steps: ['Regreso'] },
    ]);
  });

  test('desde las filas viejas del seed (Fin de semana en Guatapé)', () => {
    const rows = [
      { hora: 'Día 1 - 07:30', actividad: 'Salida desde Medellín' },
      { hora: 'Día 1 - 11:00', actividad: 'Piedra del Peñol' },
      { hora: 'Día 2 - 06:30', actividad: 'Amanecer en el embalse' },
      { hora: 'Día 2 - 13:00', actividad: 'Regreso' },
    ];
    const days = itineraryDays(rows.map(ItineraryStep.fromMap));
    expect(days.map((d) => ({ day: d.day, times: d.steps.map((s) => s.time) }))).toEqual([
      { day: 1, times: ['07:30', '11:00'] },
      { day: 2, times: ['06:30', '13:00'] },
    ]);
  });
});

test('itineraryDayLabel: «Día N»', () => {
  expect(itineraryDayLabel(1)).toBe('Día 1');
  expect(itineraryDayLabel(12)).toBe('Día 12');
});
