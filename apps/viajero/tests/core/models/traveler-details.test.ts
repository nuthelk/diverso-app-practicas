import { DocumentType, LABEL_DOCUMENT_TYPE, enumFromDb, valuesOf } from '@/core/models/enums';
import {
  BIRTH_DATE_MIN_YEAR,
  birthDateYears,
  documentNumberProblem,
  formatBirthDate,
  isNumericDocument,
  isMinorOn,
  isValidBirthDate,
  isValidContactPhone,
  isValidPhone,
  maskBirthDate,
  maskPhone,
  normalizeContactPhone,
  normalizeDocumentNumber,
  normalizePhone,
  parseBirthDate,
} from '@/core/models/traveler-details';
import { localDate, utcDate } from '@/core/utils/dates';

/**
 * Reglas puras de «Completa tus datos» (T17, D-i): la fecha de nacimiento con máscara
 * `DD/MM/AAAA`, el número de documento según su tipo y el celular. Sin reloj del dispositivo: la
 * fecha de hoy sale de `now` en hora de Bogotá.
 */

/** 27 de noviembre de 2026 a las 10:00 en Bogotá. */
const now = utcDate(2026, 11, 27, 15);

describe('DocumentType', () => {
  test('los valores son los de la BD (contrato de `public.document_type`)', () => {
    expect(valuesOf(DocumentType)).toEqual(['cc', 'ce', 'ti', 'pasaporte', 'ppt', 'rc']);
    for (const value of valuesOf(DocumentType)) expect(enumFromDb(valuesOf(DocumentType), value)).toBe(value);
    expect(enumFromDb(valuesOf(DocumentType), 'dni')).toBeNull();
  });

  test('cada tipo tiene su etiqueta, en el orden del menú', () => {
    expect(valuesOf(DocumentType).map((t) => LABEL_DOCUMENT_TYPE[t])).toEqual([
      'Cédula de ciudadanía',
      'Cédula de extranjería',
      'Tarjeta de identidad',
      'Pasaporte',
      'Permiso por Protección Temporal (PPT)',
      'Registro civil',
    ]);
  });
});

describe('parseBirthDate', () => {
  test('una fecha real y pasada da la medianoche local de ese día', () => {
    expect(parseBirthDate('17/04/1998', now)).toEqual({ ok: true, date: localDate(1998, 4, 17) });
    expect(parseBirthDate(' 29/02/2000 ', now)).toEqual({ ok: true, date: localDate(2000, 2, 29) });
  });

  test('31/02 no existe (ni el 29/02 de un año que no es bisiesto, ni el mes 13 o el día 0)', () => {
    for (const text of ['31/02/1998', '29/02/1999', '31/04/1998', '10/13/1998', '00/05/1998', '15/00/1998']) {
      expect([text, parseBirthDate(text, now)]).toEqual([text, { ok: false, problem: 'nonexistent' }]);
    }
  });

  test('una fecha futura no es válida (mañana en Bogotá); hoy sí', () => {
    expect(parseBirthDate('28/11/2026', now)).toEqual({ ok: false, problem: 'future' });
    expect(parseBirthDate('01/01/2030', now)).toEqual({ ok: false, problem: 'future' });
    expect(parseBirthDate('27/11/2026', now)).toEqual({ ok: true, date: localDate(2026, 11, 27) });
  });

  test('«hoy» es el de Bogotá: a las 21:00 de Bogotá (ya mañana en UTC) mañana sigue siendo futura', () => {
    const lateEvening = utcDate(2026, 11, 28, 2);
    expect(parseBirthDate('28/11/2026', lateEvening)).toEqual({ ok: false, problem: 'future' });
  });

  test('antes de 1900 no es válida', () => {
    expect(BIRTH_DATE_MIN_YEAR).toBe(1900);
    expect(parseBirthDate('31/12/1899', now)).toEqual({ ok: false, problem: 'tooEarly' });
    expect(parseBirthDate('01/01/1900', now)).toEqual({ ok: true, date: localDate(1900, 1, 1) });
  });

  test('isValidBirthDate aplica las mismas reglas a una fecha ya leída', () => {
    expect(isValidBirthDate(localDate(1998, 4, 17), now)).toBe(true);
    expect(isValidBirthDate(localDate(2026, 11, 27), now)).toBe(true);
    expect(isValidBirthDate(localDate(2026, 11, 28), now)).toBe(false);
    expect(isValidBirthDate(localDate(1899, 12, 31), now)).toBe(false);
  });

  test('incompleta o con otro formato', () => {
    for (const text of ['', '17/04', '17/04/98', '1998-04-17', '17-04-1998', 'aa/bb/cccc']) {
      expect([text, parseBirthDate(text, now)]).toEqual([text, { ok: false, problem: 'incomplete' }]);
    }
  });
});

describe('birthDateYears', () => {
  test('del año de hoy en Bogotá hasta el primero que acepta la fecha de nacimiento, del más nuevo al más viejo', () => {
    const years = birthDateYears(now);
    expect(years[0]).toBe(2026);
    expect(years.at(-1)).toBe(BIRTH_DATE_MIN_YEAR);
    expect(years).toHaveLength(2026 - BIRTH_DATE_MIN_YEAR + 1);
    expect(years.every((year, i) => i === 0 || year === years[i - 1]! - 1)).toBe(true);
  });

  test('cada año del rango tiene al menos un día válido y los de afuera ninguno', () => {
    const years = birthDateYears(now);
    expect(years.every((year) => isValidBirthDate(localDate(year, 1, 1), now))).toBe(true);
    expect(isValidBirthDate(localDate(years[0]! + 1, 1, 1), now)).toBe(false);
    expect(isValidBirthDate(localDate(years.at(-1)! - 1, 12, 31), now)).toBe(false);
  });

  test('en la noche de fin de año en Bogotá, el reloj UTC ya marca el año siguiente: el rango sigue en el de Bogotá', () => {
    expect(birthDateYears(utcDate(2027, 1, 1, 2))[0]).toBe(2026);
  });
});

describe('máscara de la fecha', () => {
  test('solo dígitos (máximo 8) con las barras en su lugar', () => {
    expect(maskBirthDate('1')).toBe('1');
    expect(maskBirthDate('17')).toBe('17');
    expect(maskBirthDate('170')).toBe('17/0');
    expect(maskBirthDate('1704')).toBe('17/04');
    expect(maskBirthDate('17041')).toBe('17/04/1');
    expect(maskBirthDate('17041998')).toBe('17/04/1998');
    expect(maskBirthDate('170419981')).toBe('17/04/1998');
    expect(maskBirthDate('17/04/1998')).toBe('17/04/1998');
    expect(maskBirthDate('17.04-19a98')).toBe('17/04/1998');
  });

  test('borrar el dígito después de una barra se lleva la barra (nunca queda una barra al final)', () => {
    expect(maskBirthDate('17/')).toBe('17');
    expect(maskBirthDate('17/04/')).toBe('17/04');
  });

  test('formatBirthDate escribe una fecha guardada con la misma máscara', () => {
    expect(formatBirthDate(localDate(1998, 4, 7))).toBe('07/04/1998');
  });
});

describe('número de documento', () => {
  test('normalizeDocumentNumber quita puntos, espacios y guiones y pasa a mayúsculas', () => {
    expect(normalizeDocumentNumber('1.000.234.567')).toBe('1000234567');
    expect(normalizeDocumentNumber(' 1 000-234 ')).toBe('1000234');
    expect(normalizeDocumentNumber('ab 123.456')).toBe('AB123456');
  });

  test('CC, CE, TI y PPT: solo dígitos', () => {
    for (const type of [DocumentType.citizenId, DocumentType.foreignerId, DocumentType.identityCard, DocumentType.temporaryProtectionPermit]) {
      expect(isNumericDocument(type)).toBe(true);
      expect([type, documentNumberProblem(type, '1.020.304.050')]).toEqual([type, null]);
      expect([type, documentNumberProblem(type, 'AB123456')]).toEqual([type, 'digitsOnly']);
      expect([type, documentNumberProblem(type, '12A45')]).toEqual([type, 'digitsOnly']);
    }
  });

  test('pasaporte: letras y números (también solo números)', () => {
    expect(isNumericDocument(DocumentType.passport)).toBe(false);
    expect(documentNumberProblem(DocumentType.passport, 'AB123456')).toBeNull();
    expect(documentNumberProblem(DocumentType.passport, 'ab 123 456')).toBeNull();
    expect(documentNumberProblem(DocumentType.passport, '123456789')).toBeNull();
    expect(documentNumberProblem(DocumentType.passport, 'AÑ12345')).toBe('alphanumericOnly');
    expect(documentNumberProblem(DocumentType.passport, 'AB#12345')).toBe('alphanumericOnly');
  });

  test('vacío o fuera de 4–20 caracteres (el formato que acepta la BD)', () => {
    expect(documentNumberProblem(DocumentType.citizenId, '')).toBe('empty');
    expect(documentNumberProblem(DocumentType.citizenId, ' . ')).toBe('empty');
    expect(documentNumberProblem(DocumentType.citizenId, '123')).toBe('length');
    expect(documentNumberProblem(DocumentType.citizenId, '1234')).toBeNull();
    expect(documentNumberProblem(DocumentType.passport, 'A'.repeat(20))).toBeNull();
    expect(documentNumberProblem(DocumentType.passport, 'A'.repeat(21))).toBe('length');
  });
});

describe('celular', () => {
  test('normalizePhone deja los 10 dígitos (sin espacios ni el +57 si se pegó)', () => {
    expect(normalizePhone('310 456 7890')).toBe('3104567890');
    expect(normalizePhone('+57 310 456 7890')).toBe('3104567890');
    expect(normalizePhone('573104567890')).toBe('3104567890');
    expect(normalizePhone('(310) 456-7890')).toBe('3104567890');
  });

  test('válido: un celular colombiano de 10 dígitos que empieza por 3', () => {
    expect(isValidPhone('3104567890')).toBe(true);
    expect(isValidPhone('310456789')).toBe(false);
    expect(isValidPhone('6044567890')).toBe(false);
    expect(isValidPhone('')).toBe(false);
  });

  test('maskPhone agrupa como el placeholder «300 000 0000»', () => {
    expect(maskPhone('3')).toBe('3');
    expect(maskPhone('310')).toBe('310');
    expect(maskPhone('3104')).toBe('310 4');
    expect(maskPhone('310456')).toBe('310 456');
    expect(maskPhone('3104567')).toBe('310 456 7');
    expect(maskPhone('3104567890')).toBe('310 456 7890');
    expect(maskPhone('31045678901')).toBe('310 456 7890');
    expect(maskPhone('310 ')).toBe('310');
  });
});

describe('isNumericDocument con el registro civil', () => {
  test('el registro civil, como las cédulas, lleva solo dígitos', () => {
    expect(isNumericDocument(DocumentType.civilRegistry)).toBe(true);
    expect(documentNumberProblem(DocumentType.civilRegistry, '1.234.567.890')).toBeNull();
    expect(documentNumberProblem(DocumentType.civilRegistry, 'A123456')).toBe('digitsOnly');
  });
});

describe('celular de contacto (acompañantes y emergencia): colombiano o internacional', () => {
  test('normalizeContactPhone: el colombiano queda en 10 dígitos (con o sin 57, con o sin +)', () => {
    expect(normalizeContactPhone('300 123 4567')).toBe('3001234567');
    expect(normalizeContactPhone('57 300 123 4567')).toBe('3001234567');
    expect(normalizeContactPhone('+57 300 123 4567')).toBe('3001234567');
    expect(normalizeContactPhone(' 3001234567 ')).toBe('3001234567');
  });

  test('normalizeContactPhone: con + es internacional y queda «+» y dígitos; otro +57 no se recorta', () => {
    expect(normalizeContactPhone('+34 600 111 222')).toBe('+34600111222');
    expect(normalizeContactPhone('+1 (415) 555-0132')).toBe('+14155550132');
    expect(normalizeContactPhone('+57 601 234 5678')).toBe('+576012345678');
  });

  test('normalizeContactPhone: sin dígitos queda vacío', () => {
    expect(normalizeContactPhone('')).toBe('');
    expect(normalizeContactPhone('abc')).toBe('');
    expect(normalizeContactPhone('+')).toBe('');
  });

  test('isValidContactPhone: 3 + 9 dígitos o + con 8 a 15 dígitos que no empiecen por 0', () => {
    for (const ok of ['3001234567', '3999999999', '+34600111222', '+12345678', '+123456789012345']) {
      expect([ok, isValidContactPhone(ok)]).toEqual([ok, true]);
    }
    for (const bad of ['', '2001234567', '300123456', '30012345678', '+1234567', '+1234567890123456', '+0123456789', '3001234567a', '+']) {
      expect([bad, isValidContactPhone(bad)]).toEqual([bad, false]);
    }
  });

  test('isValidPhone del comprador NO cambia: solo celular colombiano de 10 dígitos', () => {
    expect(isValidPhone('3001234567')).toBe(true);
    expect(isValidPhone('+34600111222')).toBe(false);
    expect(normalizePhone('+34 600 111 222')).toBe('34600111222');
  });
});

describe('isMinorOn: menos de 18 años a la fecha de la salida', () => {
  const departure = localDate(2026, 12, 20);

  test('17 años y 364 días: menor; el día que cumple 18: mayor', () => {
    expect(isMinorOn(localDate(2008, 12, 21), departure)).toBe(true);
    expect(isMinorOn(localDate(2008, 12, 20), departure)).toBe(false);
    expect(isMinorOn(localDate(2008, 12, 19), departure)).toBe(false);
  });

  test('cuenta por la salida, no por hoy: la misma fecha de nacimiento cambia con otra salida', () => {
    const birth = localDate(2008, 12, 15);
    expect(isMinorOn(birth, localDate(2026, 12, 14))).toBe(true);
    expect(isMinorOn(birth, localDate(2026, 12, 15))).toBe(false);
  });

  test('un recién nacido y alguien de 40 años', () => {
    expect(isMinorOn(localDate(2026, 12, 19), departure)).toBe(true);
    expect(isMinorOn(localDate(1986, 1, 1), departure)).toBe(false);
  });

  test('nacido un 29 de febrero: cumple 18 el 1 de marzo en un año que no es bisiesto', () => {
    const birth = localDate(2008, 2, 29);
    expect(isMinorOn(birth, localDate(2026, 2, 28))).toBe(true);
    expect(isMinorOn(birth, localDate(2026, 3, 1))).toBe(false);
  });
});
