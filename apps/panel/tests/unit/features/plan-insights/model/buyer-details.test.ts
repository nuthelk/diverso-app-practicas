import { describe, expect, it } from 'vitest';
import { TODAY_BOGOTA } from '@tests/fixtures';
import { ageOn, birthText, documentText, isMinorOn } from '@/features/plan-insights/model/buyer-details';

describe('edad', () => {
  it('suma un año cuando ya pasó el cumpleaños y no cuando falta', () => {
    expect(ageOn('1996-03-14', '2026-10-25')).toBe(30);
    expect(ageOn('1996-12-14', '2026-10-25')).toBe(29);
    expect(ageOn('1996-10-26', '2026-10-25')).toBe(29);
  });

  it('el día del cumpleaños ya cuenta', () => {
    expect(ageOn('1996-10-25', '2026-10-25')).toBe(30);
  });
});

describe('fecha de nacimiento con su edad', () => {
  it('«14 de mar de 1996 (30 años)», con la edad de hoy en Bogotá', () => {
    expect(birthText('1996-03-14', TODAY_BOGOTA)).toBe('14 de mar de 1996 (30 años)');
  });

  it('cuenta el día de Bogotá, no el de UTC: a las 22:00 del 25 todavía no es 26', () => {
    const lateAtNight = new Date('2026-10-26T03:00:00Z'); // 25-oct 22:00 en Bogotá
    expect(birthText('1996-10-26', lateAtNight)).toBe('26 de oct de 1996 (29 años)');
    expect(birthText('1996-10-26', new Date('2026-10-26T05:30:00Z'))).toBe('26 de oct de 1996 (30 años)');
  });

  it('un año de edad va en singular', () => {
    expect(birthText('2025-05-01', TODAY_BOGOTA)).toBe('1 de may de 2025 (1 año)');
  });

  it('sin fecha, «No registrada»', () => {
    expect(birthText(null, TODAY_BOGOTA)).toBe('No registrada');
  });
});

describe('documento', () => {
  it.each([
    ['cc', '1037654321', 'CC 1.037.654.321'],
    ['ce', '123456', 'CE 123.456'],
    ['ti', '1001238670', 'TI 1.001.238.670'],
    ['pasaporte', 'AB123456', 'Pasaporte AB123456'],
    ['ppt', '1234567', 'PPT 1234567'],
    ['rc', '1020304050', 'Registro civil 1020304050'],
  ])('%s %s se lee «%s»', (type, number, expected) => {
    expect(documentText(type, number)).toBe(expected);
  });

  it('un número que ya trae puntos no se toca; sin número, «No registrado»', () => {
    expect(documentText('cc', '1.037.654.321')).toBe('CC 1.037.654.321');
    expect(documentText('cc', null)).toBe('No registrado');
    expect(documentText(null, '1037654321')).toBe('1037654321');
  });
});

describe('menor de edad a la fecha de la salida', () => {
  it('es menor quien aún no cumple 18 el día del viaje, y deja de serlo ese mismo día', () => {
    expect(isMinorOn('2008-11-07', '2026-11-06')).toBe(true);
    expect(isMinorOn('2008-11-06', '2026-11-06')).toBe(false);
    expect(isMinorOn('1996-03-14', '2026-11-06')).toBe(false);
  });

  it('cuenta la edad el día de la salida, no hoy: quien cumple 18 antes del viaje ya es mayor', () => {
    expect(isMinorOn('2008-12-01', '2026-11-30')).toBe(true);
    expect(isMinorOn('2008-12-01', '2026-12-01')).toBe(false);
  });
});
