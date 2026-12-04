import { describe, expect, it } from 'vitest';
import {
  HOURS,
  formatTypedTime,
  minuteOptions,
  parseTimeText,
  typedTime,
  withHour,
  withMinute,
} from '@/shared/ui/time-of-day';

describe('time-of-day · leer lo escrito al terminar (salir del campo, Enter)', () => {
  it.each([
    ['07:30', '07:30'],
    ['7:30', '07:30'],
    ['730', '07:30'],
    ['0730', '07:30'],
    ['1945', '19:45'],
    ['123', '01:23'],
    ['00:00', '00:00'],
    ['23:59', '23:59'],
    [' 8:05 ', '08:05'],
  ])('«%s» es %s', (written, time) => {
    expect(parseTimeText(written)).toBe(time);
  });

  it.each([
    ['7', '07:00'],
    ['19', '19:00'],
    ['0', '00:00'],
  ])('solo la hora («%s») se entiende en punto: %s', (written, time) => {
    expect(parseTimeText(written)).toBe(time);
  });

  it.each(['24:00', '2400', '25', '12:60', '1260', '7:3', '12:345', ':30', 'abc', '', '99:99'])(
    '«%s» no es una hora de 00:00 a 23:59',
    (written) => {
      expect(parseTimeText(written)).toBeNull();
    },
  );
});

describe('time-of-day · la máscara mientras se escribe', () => {
  it('solo deja cifras y dos puntos, hasta 5 caracteres', () => {
    expect(formatTypedTime('7h30')).toBe('07:30');
    expect(formatTypedTime('07:30:00')).toBe('07:30');
    expect(formatTypedTime('ab')).toBe('');
  });

  it('cuatro cifras se vuelven HH:MM al instante', () => {
    expect(formatTypedTime('1945')).toBe('19:45');
    expect(formatTypedTime('0730')).toBe('07:30');
    expect(formatTypedTime('2599')).toBe('25:99'); // se muestra igual; al salir avisa que no es válida
  });

  it('tres cifras que solo pueden ser H:MM (la hora empieza en 3–9) se completan con el cero', () => {
    expect(formatTypedTime('730')).toBe('07:30');
    expect(formatTypedTime('945')).toBe('09:45');
  });

  it('tres cifras ambiguas («123» puede seguir a «1234») quedan como están', () => {
    expect(formatTypedTime('123')).toBe('123');
    expect(formatTypedTime('235')).toBe('235');
  });

  it('«H:MM» se completa con el cero; lo incompleto queda como está', () => {
    expect(formatTypedTime('7:30')).toBe('07:30');
    expect(formatTypedTime('7:3')).toBe('7:3');
    expect(formatTypedTime('19')).toBe('19');
    expect(formatTypedTime('')).toBe('');
  });

  it('una hora ya completa y válida se emite mientras se escribe; lo incompleto o inválido no', () => {
    expect(typedTime('07:30')).toBe('07:30');
    expect(typedTime('23:59')).toBe('23:59');
    expect(typedTime('25:99')).toBeNull();
    expect(typedTime('123')).toBeNull();
    expect(typedTime('19')).toBeNull();
    expect(typedTime('7:3')).toBeNull();
  });
});

describe('time-of-day · las columnas del selector', () => {
  it('las horas van de 00 a 23', () => {
    expect(HOURS).toHaveLength(24);
    expect(HOURS[0]).toBe('00');
    expect(HOURS.at(-1)).toBe('23');
  });

  it('los minutos van de 5 en 5', () => {
    expect(minuteOptions(null)).toEqual(['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55']);
    expect(minuteOptions('30')).toHaveLength(12);
  });

  it('un minuto que no es múltiplo de 5 se agrega en su lugar, para verlo elegido', () => {
    expect(minuteOptions('32')).toEqual(['00', '05', '10', '15', '20', '25', '30', '32', '35', '40', '45', '50', '55']);
    expect(minuteOptions('59').at(-1)).toBe('59');
    expect(minuteOptions('01').slice(0, 3)).toEqual(['00', '01', '05']);
  });

  it('elegir la hora conserva los minutos (o pone 00); elegir los minutos conserva la hora (o pone 00)', () => {
    expect(withHour('07:45', '09')).toBe('09:45');
    expect(withHour('', '09')).toBe('09:00');
    expect(withMinute('07:45', '30')).toBe('07:30');
    expect(withMinute('', '30')).toBe('00:30');
  });
});
