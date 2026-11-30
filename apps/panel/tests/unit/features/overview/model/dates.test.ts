import { describe, expect, it } from 'vitest';
import { monthEnd, monthStart, shortRange, longRange, addMonths } from '@/features/overview/model/dates';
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
