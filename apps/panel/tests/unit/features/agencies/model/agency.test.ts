import { describe, expect, it } from 'vitest';
import { daysUntilExpiry, rntValidity, suggestedValidity } from '@/features/agencies/model/agency';
import { inTimeZone, TODAY, TODAY_BOGOTA } from '@tests/fixtures';

describe('estadoVigencia', () => {
  it.each([
    [null, 'missing'],
    ['2026-10-24', 'expired'],
    ['2026-10-25', 'expiring'], // vence hoy: todavía sirve
    ['2026-11-24', 'expiring'], // 30 días: el límite
    ['2026-11-25', 'valid'], // 31 días
    ['2027-03-31', 'valid'],
  ])('rnt_vigente_hasta %s → %s', (until, expected) => {
    expect(rntValidity({ rnt_vigente_hasta: until }, TODAY)).toBe(expected);
  });

  it('no depende de la hora del día', () => {
    expect(rntValidity({ rnt_vigente_hasta: '2026-10-25' }, new Date(2026, 9, 25, 23, 59))).toBe('expiring');
  });
});

describe('diasParaVencer', () => {
  it('cuenta días enteros, negativos si ya venció', () => {
    expect(daysUntilExpiry({ rnt_vigente_hasta: '2026-11-04' }, TODAY)).toBe(10);
    expect(daysUntilExpiry({ rnt_vigente_hasta: '2026-10-25' }, TODAY)).toBe(0);
    expect(daysUntilExpiry({ rnt_vigente_hasta: '2026-10-20' }, TODAY)).toBe(-5);
  });

  it('sin vigencia devuelve null', () => {
    expect(daysUntilExpiry({ rnt_vigente_hasta: null }, TODAY)).toBeNull();
  });

  // Mediodía en Bogotá (17:00 UTC) del domingo 25-oct; 23:30 en Bogotá ya es lunes 26 en UTC y en las zonas del este.
  const NIGHT_BOGOTA = new Date(Date.UTC(2026, 9, 26, 4, 30, 0));

  it.each(['America/Bogota', 'UTC', 'Europe/Madrid', 'Asia/Tokyo', 'Pacific/Auckland', 'Pacific/Kiritimati', 'America/Los_Angeles'])(
    'cuenta los días por la fecha de Bogotá, no por la zona del navegador (%s)',
    (zone) => {
      for (const now of [TODAY_BOGOTA, NIGHT_BOGOTA]) {
        expect(inTimeZone(zone, () => daysUntilExpiry({ rnt_vigente_hasta: '2026-10-25' }, now)), zone).toBe(0);
        expect(inTimeZone(zone, () => daysUntilExpiry({ rnt_vigente_hasta: '2026-11-04' }, now)), zone).toBe(10);
        expect(inTimeZone(zone, () => daysUntilExpiry({ rnt_vigente_hasta: '2026-10-24' }, now)), zone).toBe(-1);
      }
    },
  );

  it('al cruzar la medianoche de Bogotá cambia el día (00:30 del lunes 26 en Bogotá = 05:30 UTC)', () => {
    const monday = new Date(Date.UTC(2026, 9, 26, 5, 30, 0));
    expect(daysUntilExpiry({ rnt_vigente_hasta: '2026-10-25' }, monday)).toBe(-1);
    expect(rntValidity({ rnt_vigente_hasta: '2026-10-25' }, monday)).toBe('expired');
  });

  it('el estado del RNT también sigue a Bogotá: vence hoy sigue siendo «por vencer» con el navegador adelantado', () => {
    expect(inTimeZone('Pacific/Auckland', () => rntValidity({ rnt_vigente_hasta: '2026-10-25' }, NIGHT_BOGOTA))).toBe('expiring');
  });
});

describe('vigenciaSugerida', () => {
  it('es el 31 de marzo del año siguiente', () => {
    expect(suggestedValidity(TODAY)).toBe('2027-03-31');
    expect(suggestedValidity(new Date(2027, 0, 2))).toBe('2028-03-31');
  });
});
