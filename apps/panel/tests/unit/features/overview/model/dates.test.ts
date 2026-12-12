import { describe, expect, it } from 'vitest';
import {
  monthEnd,
  monthStart,
  shortRange,
  longRange,
  addMonths,
  daysIn,
  weekdayDate,
  dayMonth,
  freshnessText,
  dayLabel,
} from '@/features/overview/model/dates';
import { inTimeZone } from '@tests/fixtures';

const ZONES = ['America/Bogota', 'Asia/Tokyo', 'Pacific/Kiritimati', 'America/Los_Angeles'];

describe('meses', () => {
  it('inicioDeMes y finDeMes: el primer y el último día, con febrero y bisiesto', () => {
    expect(monthStart('2026-11-17')).toBe('2026-11-01');
    expect(monthEnd('2026-11-17')).toBe('2026-11-30');
    expect(monthEnd('2026-12-05')).toBe('2026-12-31');
    expect(monthEnd('2026-02-10')).toBe('2026-02-28');
    expect(monthEnd('2028-02-10')).toBe('2028-02-29');
  });

  it('sumarMeses conserva el día o cae en el último del mes, y cruza de año', () => {
    expect(addMonths('2026-03-15', -1)).toBe('2026-02-15');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-10', 1)).toBe('2027-01-10');
    expect(addMonths('2027-01-10', -1)).toBe('2026-12-10');
  });

  it('no dependen de la zona horaria del navegador', () => {
    for (const zone of ZONES) {
      expect(inTimeZone(zone, () => monthEnd('2026-10-31')), zone).toBe('2026-10-31');
      expect(inTimeZone(zone, () => addMonths('2026-10-31', 1)), zone).toBe('2026-11-30');
      expect(inTimeZone(zone, () => monthStart('2026-11-01')), zone).toBe('2026-11-01');
    }
  });
});

describe('días de un rango', () => {
  it('daysIn cuenta los días con los dos extremos, también al cruzar mes, año y el cambio de hora', () => {
    expect(daysIn('2026-11-05', '2026-11-05')).toBe(1);
    expect(daysIn('2026-11-01', '2026-11-30')).toBe(30);
    expect(daysIn('2026-12-28', '2027-01-03')).toBe(7);
    expect(daysIn('2026-03-01', '2026-03-31')).toBe(31);
  });

  it('no depende de la zona horaria del navegador', () => {
    for (const zone of ZONES) {
      expect(inTimeZone(zone, () => daysIn('2026-03-01', '2026-04-01')), zone).toBe(32);
    }
  });
});

describe('fechas para la tarjeta del próximo pago', () => {
  it('weekdayDate: «lunes 14 dic», con el día de la semana completo y en minúscula', () => {
    expect(weekdayDate('2026-12-14')).toBe('lunes 14 dic');
    expect(weekdayDate('2026-11-05')).toBe('jueves 5 nov');
  });

  it('dayMonth: «30 nov»', () => {
    expect(dayMonth('2026-11-30')).toBe('30 nov');
    expect(dayMonth('2026-12-06')).toBe('6 dic');
  });
});

describe('dayLabel', () => {
  it('«Viernes, 11 de diciembre»: el día de hoy sobre el título, con coma tras el día de la semana', () => {
    expect(dayLabel('2026-12-11')).toBe('Viernes, 11 de diciembre');
    expect(dayLabel('2026-11-03')).toBe('Martes, 3 de noviembre');
  });
});

describe('freshnessText', () => {
  const loaded = new Date(Date.UTC(2026, 10, 3, 17, 0, 0));
  const after = (ms: number) => new Date(loaded.getTime() + ms);
  const MIN = 60_000;

  it('menos de un minuto: «ahora»', () => {
    expect(freshnessText(loaded, after(0))).toBe('Actualizado ahora');
    expect(freshnessText(loaded, after(59_000))).toBe('Actualizado ahora');
  });

  it('minutos enteros, hasta una hora', () => {
    expect(freshnessText(loaded, after(MIN))).toBe('Actualizado hace 1 min');
    expect(freshnessText(loaded, after(2 * MIN + 30_000))).toBe('Actualizado hace 2 min');
    expect(freshnessText(loaded, after(59 * MIN))).toBe('Actualizado hace 59 min');
  });

  it('desde una hora, en horas', () => {
    expect(freshnessText(loaded, after(60 * MIN))).toBe('Actualizado hace 1 h');
    expect(freshnessText(loaded, after(150 * MIN))).toBe('Actualizado hace 2 h');
  });

  it('un reloj que va atrás no da un tiempo negativo', () => {
    expect(freshnessText(loaded, after(-5 * MIN))).toBe('Actualizado ahora');
  });
});

describe('rangos en texto', () => {
  it('rangoCorto: un día, dentro de un mes o entre dos meses', () => {
    expect(shortRange('2026-11-09', '2026-11-09')).toBe('lun 9 nov');
    expect(shortRange('2026-11-05', '2026-11-11')).toBe('5–11 nov');
    expect(shortRange('2026-10-28', '2026-11-03')).toBe('28 oct – 3 nov');
  });

  it('rangoLargo: un solo día se escribe completo; si no, como rangoTexto', () => {
    expect(longRange('2026-11-05', '2026-11-05')).toBe('Jueves 5 de noviembre');
    expect(longRange('2026-11-05', '2026-11-11')).toBe('Del 5 al 11 de noviembre');
    expect(longRange('2026-10-26', '2026-11-01')).toBe('Del 26 de octubre al 1 de noviembre');
  });
});
