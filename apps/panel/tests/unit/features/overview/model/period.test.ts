import { describe, expect, it } from 'vitest';
import {
  isInitialPeriod,
  PRESETS,
  dayPeriod,
  rangePeriod,
  weekPeriod,
  initialPeriod,
  presetPeriod,
  chipText,
  previousPeriod,
  periodTitle,
  periodPhrase,
} from '@/features/overview/model/period';
import { inTimeZone } from '@tests/fixtures';

/** Miércoles 11-nov-2026, 12:00 en Bogotá. */
const WEDNESDAY = new Date(Date.UTC(2026, 10, 11, 17, 0, 0));
const ZONES = ['America/Bogota', 'Asia/Tokyo', 'Pacific/Kiritimati', 'America/Los_Angeles'];

describe('períodos predefinidos', () => {
  it('Hoy, Esta semana (lunes a domingo), Este mes y Próximos 30 días', () => {
    expect(presetPeriod('today', WEDNESDAY)).toEqual({ kind: 'today', from: '2026-11-11', to: '2026-11-11' });
    expect(presetPeriod('thisWeek', WEDNESDAY)).toEqual({ kind: 'thisWeek', from: '2026-11-09', to: '2026-11-15' });
    expect(presetPeriod('thisMonth', WEDNESDAY)).toEqual({ kind: 'thisMonth', from: '2026-11-01', to: '2026-11-30' });
    expect(presetPeriod('next30', WEDNESDAY)).toEqual({ kind: 'next30', from: '2026-11-11', to: '2026-12-10' });
  });

  it('el domingo todavía es de la semana que empezó el lunes anterior', () => {
    const sunday = new Date(Date.UTC(2026, 10, 15, 17, 0, 0));
    expect(presetPeriod('thisWeek', sunday)).toMatchObject({ from: '2026-11-09', to: '2026-11-15' });
  });

  it('el día es el de Bogotá, no el del navegador', () => {
    // 11-nov 22:00 en Bogotá = 12-nov 03:00 UTC: un navegador adelantado ya vería el 12.
    const night = new Date(Date.UTC(2026, 10, 12, 3, 0, 0));
    for (const zone of ZONES) {
      expect(inTimeZone(zone, () => presetPeriod('today', night)), zone).toMatchObject({ from: '2026-11-11', to: '2026-11-11' });
      expect(inTimeZone(zone, () => presetPeriod('thisMonth', night)), zone).toMatchObject({ from: '2026-11-01', to: '2026-11-30' });
    }
  });

  it('los atajos, en orden, con el texto de los botones', () => {
    expect(PRESETS.map((p) => [p.kind, p.text])).toEqual([
      ['today', 'Hoy'],
      ['thisWeek', 'Esta semana'],
      ['thisMonth', 'Este mes'],
      ['next30', 'Próximos 30 días'],
    ]);
  });

  it('por defecto el Resumen muestra el mes en curso', () => {
    expect(initialPeriod(WEDNESDAY)).toEqual({ kind: 'thisMonth', from: '2026-11-01', to: '2026-11-30' });
    expect(isInitialPeriod(presetPeriod('thisMonth', WEDNESDAY))).toBe(true);
    expect(isInitialPeriod(presetPeriod('today', WEDNESDAY))).toBe(false);
    // Elegir a mano los mismos días es un filtro: el chip se puede quitar.
    expect(isInitialPeriod(rangePeriod('2026-11-01', '2026-11-30'))).toBe(false);
  });
});

describe('día, semana y rango elegidos en el calendario', () => {
  it('un día', () => {
    expect(dayPeriod('2026-11-05')).toEqual({ kind: 'day', from: '2026-11-05', to: '2026-11-05' });
  });

  it('una semana se normaliza a lunes–domingo desde cualquiera de sus días', () => {
    const week = { kind: 'week', from: '2026-11-09', to: '2026-11-15' };
    expect(weekPeriod('2026-11-09')).toEqual(week);
    expect(weekPeriod('2026-11-12')).toEqual(week);
    expect(weekPeriod('2026-11-15')).toEqual(week);
  });

  it('una semana puede cruzar de mes', () => {
    expect(weekPeriod('2026-10-28')).toEqual({ kind: 'week', from: '2026-10-26', to: '2026-11-01' });
  });

  it('un rango se ordena aunque se elija el último día primero; el mismo día dos veces es un día', () => {
    expect(rangePeriod('2026-11-12', '2026-11-05')).toEqual({ kind: 'range', from: '2026-11-05', to: '2026-11-12' });
    expect(rangePeriod('2026-11-05', '2026-11-12')).toEqual({ kind: 'range', from: '2026-11-05', to: '2026-11-12' });
    expect(rangePeriod('2026-11-05', '2026-11-05')).toEqual({ kind: 'day', from: '2026-11-05', to: '2026-11-05' });
  });
});

describe('textoChip', () => {
  const chip = (p: Parameters<typeof chipText>[0]) => chipText(p, WEDNESDAY);

  it('los atajos llevan su nombre y el rango', () => {
    expect(chip(presetPeriod('today', WEDNESDAY))).toBe('Hoy · mié 11 nov');
    expect(chip(presetPeriod('thisWeek', WEDNESDAY))).toBe('Esta semana · 9–15 nov');
    expect(chip(presetPeriod('thisMonth', WEDNESDAY))).toBe('Este mes · 1–30 nov');
    expect(chip(presetPeriod('next30', WEDNESDAY))).toBe('Próximos 30 días · 11 nov – 10 dic');
  });

  it('un día, una semana elegida y un rango', () => {
    expect(chip(dayPeriod('2026-11-05'))).toBe('jue 5 nov');
    expect(chip(weekPeriod('2026-11-04'))).toBe('Semana 2–8 nov');
    expect(chip(rangePeriod('2026-11-05', '2026-11-12'))).toBe('5–12 nov');
    expect(chip(rangePeriod('2026-10-28', '2026-11-03'))).toBe('28 oct – 3 nov');
  });

  it('fuera del año en curso añade el año para que no haya duda', () => {
    expect(chip(dayPeriod('2027-01-04'))).toBe('lun 4 ene 2027');
    expect(chip(rangePeriod('2027-01-04', '2027-01-10'))).toBe('4–10 ene 2027');
    expect(chip(rangePeriod('2026-12-28', '2027-01-03'))).toBe('28 dic – 3 ene 2027');
  });
});

describe('previousPeriod', () => {
  it('el período anterior de igual largo, pegado al actual', () => {
    expect(previousPeriod({ from: '2026-11-05', to: '2026-11-05' })).toEqual({ from: '2026-11-04', to: '2026-11-04' });
    expect(previousPeriod({ from: '2026-11-09', to: '2026-11-15' })).toEqual({ from: '2026-11-02', to: '2026-11-08' });
    // Un mes de 30 días se compara con los 30 días anteriores, no con el mes calendario anterior.
    expect(previousPeriod({ from: '2026-11-01', to: '2026-11-30' })).toEqual({ from: '2026-10-02', to: '2026-10-31' });
  });

  it('cruza de mes y de año', () => {
    expect(previousPeriod({ from: '2027-01-01', to: '2027-01-07' })).toEqual({ from: '2026-12-25', to: '2026-12-31' });
  });

  it('acepta un período completo y no depende de la zona horaria', () => {
    for (const zone of ZONES) {
      expect(inTimeZone(zone, () => previousPeriod(presetPeriod('next30', WEDNESDAY))), zone).toEqual({ from: '2026-10-12', to: '2026-11-10' });
    }
  });
});

describe('el período dentro de una frase', () => {
  it('tituloPeriodo: el mes por su nombre; lo demás como rango', () => {
    expect(periodTitle(presetPeriod('thisMonth', WEDNESDAY))).toBe('Noviembre de 2026');
    expect(periodTitle(weekPeriod('2026-11-11'))).toBe('Del 9 al 15 de noviembre');
    expect(periodTitle(dayPeriod('2026-11-05'))).toBe('Jueves 5 de noviembre');
  });

  it('viajesDe: «No hay salidas …»', () => {
    expect(periodPhrase(presetPeriod('thisMonth', WEDNESDAY))).toBe('de noviembre de 2026');
    expect(periodPhrase(dayPeriod('2026-11-05'))).toBe('del jueves 5 de noviembre');
    expect(periodPhrase(rangePeriod('2026-11-05', '2026-11-12'))).toBe('del 5 al 12 de noviembre');
  });
});
