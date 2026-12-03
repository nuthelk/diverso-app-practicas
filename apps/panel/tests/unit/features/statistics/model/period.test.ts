import { describe, expect, it } from 'vitest';
import { inTimeZone } from '@tests/fixtures';
import {
  customPeriod,
  customRangeIssue,
  daysIn,
  inRange,
  initialPeriod,
  monthsIn,
  periodSummary,
  presetPeriod,
  previousPeriod,
  PRESETS,
} from '@/features/statistics/model/period';

/** Martes 3-nov-2026, 12:00 en Bogotá (17:00 UTC). */
const TUESDAY = new Date(Date.UTC(2026, 10, 3, 17, 0, 0));
/** Lunes 30-nov-2026, 22:00 en Bogotá: en UTC ya es 1 de diciembre. */
const NIGHT = new Date(Date.UTC(2026, 11, 1, 3, 0, 0));

describe('atajos del período', () => {
  it('«30 días», «3 meses» y «6 meses», en ese orden', () => {
    expect(PRESETS.map((p) => p.text)).toEqual(['30 días', '3 meses', '6 meses']);
  });

  it('«30 días»: los últimos 30 días de viaje hasta hoy (Bogotá), hoy incluido', () => {
    expect(presetPeriod('days30', TUESDAY)).toEqual({ kind: 'days30', from: '2026-10-05', to: '2026-11-03' });
  });

  it('«3 meses» y «6 meses»: meses de calendario completos, el actual incluido', () => {
    expect(presetPeriod('months3', TUESDAY)).toEqual({ kind: 'months3', from: '2026-09-01', to: '2026-11-30' });
    expect(presetPeriod('months6', TUESDAY)).toEqual({ kind: 'months6', from: '2026-06-01', to: '2026-11-30' });
  });

  it('abre en «6 meses», como el diseño', () => {
    expect(initialPeriod(TUESDAY)).toEqual(presetPeriod('months6', TUESDAY));
  });

  it('el día de hoy es el de Bogotá, no el del navegador ni el de UTC', () => {
    for (const zone of ['UTC', 'Asia/Tokyo', 'America/Bogota', 'America/Los_Angeles']) {
      inTimeZone(zone, () => {
        expect(presetPeriod('months6', NIGHT), zone).toEqual({ kind: 'months6', from: '2026-06-01', to: '2026-11-30' });
        expect(presetPeriod('days30', NIGHT).to, zone).toBe('2026-11-30');
      });
    }
  });
});

describe('largo del período', () => {
  it('cuenta los días con los dos extremos', () => {
    expect(daysIn({ from: '2026-10-05', to: '2026-11-03' })).toBe(30);
    expect(daysIn({ from: '2026-11-10', to: '2026-11-10' })).toBe(1);
    expect(daysIn({ from: '2026-06-01', to: '2026-11-30' })).toBe(183);
  });

  it('no se corre un día por el cambio de horario de otras zonas', () => {
    inTimeZone('America/New_York', () => {
      expect(daysIn({ from: '2026-03-01', to: '2026-03-31' })).toBe(31);
      expect(daysIn({ from: '2026-10-25', to: '2026-11-07' })).toBe(14);
    });
  });

  it('meses completos de calendario: cuántos son; si no empieza el 1 o no termina el último día, null', () => {
    expect(monthsIn({ from: '2026-06-01', to: '2026-11-30' })).toBe(6);
    expect(monthsIn({ from: '2025-12-01', to: '2026-01-31' })).toBe(2);
    expect(monthsIn({ from: '2028-02-01', to: '2028-02-29' })).toBe(1);
    expect(monthsIn({ from: '2026-10-05', to: '2026-11-03' })).toBeNull();
    expect(monthsIn({ from: '2026-11-01', to: '2026-11-15' })).toBeNull();
  });

  it('un día está en el rango con los dos extremos incluidos', () => {
    const range = { from: '2026-11-01', to: '2026-11-30' };
    expect(inRange('2026-11-01', range)).toBe(true);
    expect(inRange('2026-11-30', range)).toBe(true);
    expect(inRange('2026-10-31', range)).toBe(false);
    expect(inRange('2026-12-01', range)).toBe(false);
  });
});

describe('período anterior (el de la comparación)', () => {
  it('con meses completos: los mismos meses justo antes', () => {
    expect(previousPeriod({ from: '2026-06-01', to: '2026-11-30' })).toEqual({ from: '2025-12-01', to: '2026-05-31' });
    expect(previousPeriod({ from: '2026-09-01', to: '2026-11-30' })).toEqual({ from: '2026-06-01', to: '2026-08-31' });
    expect(previousPeriod({ from: '2028-03-01', to: '2028-03-31' })).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });

  it('con días sueltos: los mismos días justo antes', () => {
    expect(previousPeriod({ from: '2026-10-05', to: '2026-11-03' })).toEqual({ from: '2026-09-05', to: '2026-10-04' });
    expect(previousPeriod({ from: '2026-11-10', to: '2026-11-12' })).toEqual({ from: '2026-11-07', to: '2026-11-09' });
    expect(previousPeriod({ from: '2026-01-02', to: '2026-01-02' })).toEqual({ from: '2026-01-01', to: '2026-01-01' });
  });
});

describe('rango personalizado', () => {
  it('es de tipo «custom» con sus dos fechas', () => {
    expect(customPeriod('2026-11-01', '2026-11-15')).toEqual({ kind: 'custom', from: '2026-11-01', to: '2026-11-15' });
  });

  it('pide las dos fechas, en orden y de hasta dos años; dice en qué campo está el problema', () => {
    expect(customRangeIssue({ from: '', to: '' })).toEqual({ field: 'from', message: 'Elige la fecha «Desde».' });
    expect(customRangeIssue({ from: '', to: '2026-11-30' })).toEqual({ field: 'from', message: 'Elige la fecha «Desde».' });
    expect(customRangeIssue({ from: '2026-11-01', to: '' })).toEqual({ field: 'to', message: 'Elige la fecha «Hasta».' });
    expect(customRangeIssue({ from: '2026-11-30', to: '2026-11-01' })).toEqual({
      field: 'to',
      message: 'La fecha «Hasta» no puede ser anterior a «Desde».',
    });
    expect(customRangeIssue({ from: '2024-11-01', to: '2026-11-02' })).toEqual({
      field: 'to',
      message: 'Elige un rango de hasta dos años.',
    });
  });

  it('un rango válido no tiene problemas (un solo día y dos años justos también valen)', () => {
    expect(customRangeIssue({ from: '2026-11-01', to: '2026-11-30' })).toBeNull();
    expect(customRangeIssue({ from: '2026-11-10', to: '2026-11-10' })).toBeNull();
    expect(customRangeIssue({ from: '2024-11-02', to: '2026-11-01' })).toBeNull();
  });
});

describe('la frase del período (bajo el título)', () => {
  const summary = (from: string, to: string) => periodSummary('EcoAndes Viajes', { from, to }, previousPeriod({ from, to }));

  it('meses del mismo año, comparados con los mismos meses anteriores', () => {
    expect(summary('2026-06-01', '2026-11-30')).toBe(
      'EcoAndes Viajes: viajes de junio a noviembre de 2026, comparados con los seis meses anteriores (dic 2025 – may 2026).',
    );
    expect(summary('2026-09-01', '2026-11-30')).toBe(
      'EcoAndes Viajes: viajes de septiembre a noviembre de 2026, comparados con los tres meses anteriores (jun – ago 2026).',
    );
  });

  it('un solo mes, o meses que cruzan de año', () => {
    expect(summary('2026-02-01', '2026-02-28')).toBe(
      'EcoAndes Viajes: viajes de febrero de 2026, comparados con el mes anterior (ene 2026).',
    );
    expect(summary('2025-12-01', '2026-01-31')).toBe(
      'EcoAndes Viajes: viajes de diciembre de 2025 a enero de 2026, comparados con los dos meses anteriores (oct – nov 2025).',
    );
  });

  it('días sueltos: del día al día, comparados con los mismos días anteriores', () => {
    expect(summary('2026-10-05', '2026-11-03')).toBe(
      'EcoAndes Viajes: viajes del 5 de octubre al 3 de noviembre de 2026, comparados con los 30 días anteriores (5 sep – 4 oct 2026).',
    );
    expect(summary('2025-12-20', '2026-01-05')).toBe(
      'EcoAndes Viajes: viajes del 20 de diciembre de 2025 al 5 de enero de 2026, comparados con los 17 días anteriores (3–19 dic 2025).',
    );
    expect(summary('2026-11-10', '2026-11-12')).toBe(
      'EcoAndes Viajes: viajes del 10 al 12 de noviembre de 2026, comparados con los 3 días anteriores (7–9 nov 2026).',
    );
  });

  it('un solo día', () => {
    expect(summary('2026-11-10', '2026-11-10')).toBe(
      'EcoAndes Viajes: viajes del 10 de noviembre de 2026, comparados con el día anterior (9 nov 2026).',
    );
  });

  it('un período anterior que cruza de año lleva los dos años', () => {
    expect(summary('2026-01-05', '2026-01-14')).toBe(
      'EcoAndes Viajes: viajes del 5 al 14 de enero de 2026, comparados con los 10 días anteriores (26 dic 2025 – 4 ene 2026).',
    );
    expect(summary('2026-01-01', '2026-01-10')).toBe(
      'EcoAndes Viajes: viajes del 1 al 10 de enero de 2026, comparados con los 10 días anteriores (22–31 dic 2025).',
    );
  });
});
