import { describe, expect, it } from 'vitest';
import { composeDuration, unitOptions, parseDuration } from '@/features/plans/model/duration';

describe('componerDuracion', () => {
  it.each([
    [1, 'days', '1 día'],
    [2, 'days', '2 días'],
    [1, 'hours', '1 hora'],
    [4, 'hours', '4 horas'],
    [1, 'minutes', '1 minuto'],
    [90, 'minutes', '90 minutos'],
    [1.5, 'hours', '1.5 horas'],
  ] as const)('%s %s → «%s»', (amount, unit, expected) => {
    expect(composeDuration(amount, unit)).toBe(expected);
  });

  it.each([null, 0, -3])('cantidad %s → texto vacío', (amount) => {
    expect(composeDuration(amount, 'days')).toBe('');
  });
});

describe('parsearDuracion', () => {
  it.each([
    ['1 día', 1, 'days'],
    ['2 días / 1 noche', 2, 'days'],
    ['4 horas', 4, 'hours'],
    ['2,5 horas', 2.5, 'hours'],
    ['90 minutos', 90, 'minutes'],
    ['3 DIAS', 3, 'days'],
  ])('«%s» → %s %s', (text, amount, unit) => {
    expect(parseDuration(text)).toEqual({ amount, unit });
  });

  it.each(['', 'Medio día', 'Todo el día'])('«%s» no se entiende: sin cantidad y en días', (text) => {
    expect(parseDuration(text)).toEqual({ amount: null, unit: 'days' });
  });
});

describe('opcionesUnidad', () => {
  it('en singular solo cuando la cantidad es 1', () => {
    expect(unitOptions(1)).toEqual([
      { value: 'days', label: 'día' },
      { value: 'hours', label: 'hora' },
      { value: 'minutes', label: 'minuto' },
    ]);
  });

  it.each([2, 0, null])('en plural con cantidad %s', (amount) => {
    expect(unitOptions(amount).map((o) => o.label)).toEqual(['días', 'horas', 'minutos']);
  });
});
