import { DocumentType } from '@/core/models/enums';
import {
  companionNameProblem,
  emptyCompanionDraft,
  normalizeFullName,
  validateCompanion,
  type CompanionDraft,
} from '@/core/models/companion';
import { localDate, utcDate } from '@/core/utils/dates';

/**
 * Reglas de cada acompañante (contrato de «Datos de los acompañantes al comprar»): nombre completo,
 * fecha de nacimiento, tipo y número de documento, celular y celular de emergencia. «Menor de edad»
 * es menos de 18 años a la fecha de la SALIDA, no a la de hoy.
 */

/** 7 de diciembre de 2026, 10:00 en Bogotá. */
const now = utcDate(2026, 12, 7, 15);
/** La salida es el 20 de diciembre de 2026 (13 días después de «hoy»). */
const departure = localDate(2026, 12, 20);

const adult: CompanionDraft = {
  name: 'Camila Restrepo Gómez',
  birthDate: '17/04/1998',
  documentType: DocumentType.citizenId,
  documentNumber: '1.020.304.050',
  phone: '300 123 4567',
  emergencyPhone: '+34 600 111 222',
};

const minor: CompanionDraft = {
  name: 'Mateo Restrepo',
  birthDate: '05/03/2015',
  documentType: DocumentType.civilRegistry,
  documentNumber: '1234567890',
  phone: '',
  emergencyPhone: '3101234567',
};

const draft = (changes: Partial<CompanionDraft>, base = adult): CompanionDraft => ({ ...base, ...changes });
const problemsOf = (d: CompanionDraft, dep = departure) => {
  const result = validateCompanion(d, dep, now);
  return result.ok ? null : result.problems;
};

describe('companionNameProblem / normalizeFullName', () => {
  test('el nombre completo lleva al menos dos palabras; los espacios de más se limpian', () => {
    expect(companionNameProblem('')).toBe('empty');
    expect(companionNameProblem('   ')).toBe('empty');
    expect(companionNameProblem('Camila')).toBe('fullName');
    expect(companionNameProblem('Camila Restrepo')).toBeNull();
    expect(companionNameProblem('  Camila   Restrepo  ')).toBeNull();
    expect(normalizeFullName('  Camila    Restrepo ')).toBe('Camila Restrepo');
  });

  test('el largo va de 3 a 120 caracteres', () => {
    expect(companionNameProblem('A B')).toBeNull();
    const longest = `${'a'.repeat(59)} ${'b'.repeat(60)}`;
    expect(longest).toHaveLength(120);
    expect(companionNameProblem(longest)).toBeNull();
    expect(companionNameProblem(`${'a'.repeat(60)} ${'b'.repeat(60)}`)).toBe('length');
  });
});

describe('validateCompanion', () => {
  test('un adulto con todo bien se normaliza: nombre limpio, documento sin puntos, celular de 10 dígitos y el internacional con +', () => {
    expect(validateCompanion(adult, departure, now)).toEqual({
      ok: true,
      companion: {
        name: 'Camila Restrepo Gómez',
        birthDate: localDate(1998, 4, 17),
        documentType: 'cc',
        documentNumber: '1020304050',
        phone: '3001234567',
        emergencyPhone: '+34600111222',
      },
    });
  });

  test('un menor sin celular es válido: el celular queda en null y el de emergencia sigue siendo obligatorio', () => {
    expect(validateCompanion(minor, departure, now)).toEqual({
      ok: true,
      companion: {
        name: 'Mateo Restrepo',
        birthDate: localDate(2015, 3, 5),
        documentType: 'rc',
        documentNumber: '1234567890',
        phone: null,
        emergencyPhone: '3101234567',
      },
    });
    expect(problemsOf(draft({ emergencyPhone: '' }, minor))).toEqual({ emergencyPhone: 'empty' });
  });

  test('un menor que sí escribe celular lo guarda; si está mal, se rechaza', () => {
    const ok = validateCompanion(draft({ phone: '57 310 123 4567' }, minor), departure, now);
    expect(ok.ok && ok.companion.phone).toBe('3101234567');
    expect(problemsOf(draft({ phone: '12345' }, minor))).toEqual({ phone: 'invalid' });
  });

  test('el celular de un adulto es obligatorio', () => {
    expect(problemsOf(draft({ phone: '' }))).toEqual({ phone: 'empty' });
    expect(problemsOf(draft({ phone: '   ' }))).toEqual({ phone: 'empty' });
  });

  test('todo vacío: cada campo avisa lo suyo (sin fecha no se juzga la edad ni el tipo de documento)', () => {
    expect(problemsOf(emptyCompanionDraft())).toEqual({
      name: 'empty',
      birthDate: 'empty',
      documentNumber: 'empty',
      phone: 'empty',
      emergencyPhone: 'empty',
    });
  });

  test('nombre: una sola palabra no es un nombre completo', () => {
    expect(problemsOf(draft({ name: 'Camila' }))).toEqual({ name: 'fullName' });
  });

  test('fecha de nacimiento: incompleta, inexistente, futura, anterior a 1900', () => {
    expect(problemsOf(draft({ birthDate: '17/04' }))).toEqual({ birthDate: 'incomplete' });
    expect(problemsOf(draft({ birthDate: '31/02/1998' }))).toEqual({ birthDate: 'nonexistent' });
    expect(problemsOf(draft({ birthDate: '08/12/2026' }))).toEqual({ birthDate: 'future' });
    expect(problemsOf(draft({ birthDate: '31/12/1899' }))).toEqual({ birthDate: 'tooEarly' });
  });

  test('«hoy» para la fecha de nacimiento es el de Bogotá: nacer hoy es válido (y es menor)', () => {
    expect(problemsOf(draft({ birthDate: '07/12/2026', documentType: DocumentType.civilRegistry }))).toBeNull();
  });

  describe('mayor o menor de edad se decide a la fecha de la SALIDA', () => {
    test('cumple 18 el día de la salida: ya es mayor (cc sí, rc no)', () => {
      const turns18OnDeparture = '20/12/2008';
      expect(problemsOf(draft({ birthDate: turns18OnDeparture, documentType: DocumentType.citizenId }))).toBeNull();
      // Y siendo mayor, el celular es obligatorio.
      expect(problemsOf(draft({ birthDate: turns18OnDeparture, phone: '' }))).toEqual({ phone: 'empty' });
      expect(problemsOf(draft({ birthDate: turns18OnDeparture, documentType: DocumentType.civilRegistry }))).toEqual({
        documentType: 'minorsOnly',
      });
    });

    test('cumple 18 un día DESPUÉS de la salida: todavía es menor (rc sí, cc no, celular opcional)', () => {
      const turns18AfterDeparture = '21/12/2008';
      expect(problemsOf(draft({ birthDate: turns18AfterDeparture, documentType: DocumentType.civilRegistry, phone: '' }))).toBeNull();
      expect(problemsOf(draft({ birthDate: turns18AfterDeparture, documentType: DocumentType.citizenId }))).toEqual({
        documentType: 'adultsOnly',
      });
    });

    test('tiene 17 hoy pero cumple 18 antes de la salida: es mayor', () => {
      // Hoy (07/12/2026) tiene 17; a la salida (20/12/2026) tiene 18: cuenta como mayor.
      const between = '15/12/2008';
      expect(problemsOf(draft({ birthDate: between, documentType: DocumentType.citizenId }))).toBeNull();
    });

    test('con otra salida la misma persona cambia de lado', () => {
      const birthDate = '15/12/2008';
      // Salida el 10/12: tiene 17 (menor): la cédula no vale y el celular es opcional.
      expect(problemsOf(draft({ birthDate, documentType: DocumentType.citizenId }), localDate(2026, 12, 10))).toEqual({
        documentType: 'adultsOnly',
      });
    });

    test('un adulto con registro civil, o un menor con cédula, se rechaza en el tipo de documento', () => {
      expect(problemsOf(draft({ documentType: DocumentType.civilRegistry }))).toEqual({ documentType: 'minorsOnly' });
      expect(problemsOf(draft({ documentType: DocumentType.citizenId }, minor))).toEqual({ documentType: 'adultsOnly' });
    });

    test('los demás tipos sirven para mayores y menores: ce, ti, pasaporte, ppt', () => {
      for (const documentType of [DocumentType.foreignerId, DocumentType.identityCard, DocumentType.temporaryProtectionPermit]) {
        expect(problemsOf(draft({ documentType }))).toBeNull();
        expect(problemsOf(draft({ documentType, documentNumber: '1234567890' }, minor))).toBeNull();
      }
      expect(problemsOf(draft({ documentType: DocumentType.passport, documentNumber: 'ab-123456' }))).toBeNull();
    });
  });

  test('número de documento: las mismas reglas de `documentNumberProblem` según el tipo', () => {
    expect(problemsOf(draft({ documentNumber: '' }))).toEqual({ documentNumber: 'empty' });
    expect(problemsOf(draft({ documentNumber: 'AB123456' }))).toEqual({ documentNumber: 'digitsOnly' });
    expect(problemsOf(draft({ documentNumber: '123' }))).toEqual({ documentNumber: 'length' });
    expect(problemsOf(draft({ documentNumber: '1'.repeat(21) }))).toEqual({ documentNumber: 'length' });
    expect(problemsOf(draft({ documentType: DocumentType.passport, documentNumber: 'AB 12$456' }))).toEqual({
      documentNumber: 'alphanumericOnly',
    });
    // El registro civil también lleva solo dígitos.
    expect(problemsOf(draft({ documentNumber: 'AB123456' }, minor))).toEqual({ documentNumber: 'digitsOnly' });
  });

  test('celulares: 57 + 10 dígitos se guarda en 10; con + es internacional; lo demás no sirve', () => {
    const phoneOf = (text: string) => {
      const r = validateCompanion(draft({ phone: text }), departure, now);
      return r.ok ? r.companion.phone : r.problems.phone;
    };
    expect(phoneOf('3001234567')).toBe('3001234567');
    expect(phoneOf('573001234567')).toBe('3001234567');
    expect(phoneOf('+57 300 123 4567')).toBe('3001234567');
    expect(phoneOf('+1 (415) 555-0132')).toBe('+14155550132');
    expect(phoneOf('2001234567')).toBe('invalid');
    expect(phoneOf('300123456')).toBe('invalid');
    expect(phoneOf('+0123456789')).toBe('invalid');
    expect(phoneOf('+123456')).toBe('invalid');
    expect(phoneOf('abc')).toBe('empty');
  });

  test('el celular de emergencia pasa por la misma regla', () => {
    expect(problemsOf(draft({ emergencyPhone: '123' }))).toEqual({ emergencyPhone: 'invalid' });
    expect(problemsOf(draft({ emergencyPhone: '+34 600 111 222' }))).toBeNull();
  });

  test('varios problemas a la vez se devuelven todos', () => {
    expect(problemsOf(draft({ name: 'Camila', documentNumber: '12', phone: '1', emergencyPhone: '' }))).toEqual({
      name: 'fullName',
      documentNumber: 'length',
      phone: 'invalid',
      emergencyPhone: 'empty',
    });
  });
});
