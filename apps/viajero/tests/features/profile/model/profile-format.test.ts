import { phoneText, travelerSinceText } from '@/features/profile/model/profile-format';

/**
 * Textos de «Perfil» (`FinalPerfil`, T18): «Viajero desde noviembre de 2026» con el mes de BOGOTÁ
 * (el alta es un instante: de 19:00 a 24:00 en Bogotá la fecha UTC ya es la del día siguiente) y
 * el teléfono «+57 310 456 7890».
 */

describe('travelerSinceText', () => {
  test('mes en minúscula y año', () => {
    expect(travelerSinceText(new Date('2026-11-02T15:00:00Z'))).toBe('Viajero desde noviembre de 2026');
  });

  test('cerca de la medianoche UTC manda la fecha de Bogotá (UTC−5), no la UTC ni la del teléfono', () => {
    // 1 de diciembre 03:30 UTC = 30 de noviembre 22:30 en Bogotá.
    expect(travelerSinceText(new Date('2026-12-01T03:30:00Z'))).toBe('Viajero desde noviembre de 2026');
    // Año nuevo: 04:59 UTC todavía es 31 de diciembre en Bogotá; a las 05:00 ya es enero.
    expect(travelerSinceText(new Date('2027-01-01T04:59:59Z'))).toBe('Viajero desde diciembre de 2026');
    expect(travelerSinceText(new Date('2027-01-01T05:00:00Z'))).toBe('Viajero desde enero de 2027');
  });
});

describe('phoneText', () => {
  test('un celular guardado como 10 dígitos va con +57 y agrupado como la máscara', () => {
    expect(phoneText('3104567890')).toBe('+57 310 456 7890');
  });

  test('si se guardó con el 57 o con espacios, igual', () => {
    expect(phoneText('573104567890')).toBe('+57 310 456 7890');
    expect(phoneText('+57 310 456 7890')).toBe('+57 310 456 7890');
  });

  test('sin teléfono: null', () => {
    expect(phoneText(null)).toBeNull();
    expect(phoneText('')).toBeNull();
    expect(phoneText('   ')).toBeNull();
  });

  test('un teléfono que no es un celular colombiano (dato viejo) se muestra tal cual', () => {
    expect(phoneText(' 604 444 5555 ext 2 ')).toBe('604 444 5555 ext 2');
  });
});
