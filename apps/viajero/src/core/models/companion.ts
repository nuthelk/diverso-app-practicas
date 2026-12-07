import { DocumentType } from './enums';
import {
  documentNumberProblem,
  isMinorOn,
  isValidContactPhone,
  normalizeContactPhone,
  normalizeDocumentNumber,
  parseBirthDate,
  type BirthDateProblem,
  type DocumentNumberProblem,
} from './traveler-details';

/**
 * Un acompañante de la reserva (`booking_companions`, migración 0030): quien compra viaja con
 * `pax − 1` personas y la agencia necesita lo mismo de todas para el seguro y la lista de viajeros.
 * Los valores ya vienen validados y normalizados con [validateCompanion].
 */
export interface Companion {
  /** Nombre completo, sin espacios de más. */
  name: string;
  /** Medianoche local del día de nacimiento. */
  birthDate: Date;
  documentType: DocumentType;
  /** Sin puntos, espacios ni guiones y en mayúsculas (`normalizeDocumentNumber`). */
  documentNumber: string;
  /** Colombiano de 10 dígitos o internacional con `+`; null en un menor que no tiene celular. */
  phone: string | null;
  /** Obligatorio para todos: colombiano de 10 dígitos o internacional con `+`. */
  emergencyPhone: string;
}

/** Lo que se escribe en el formulario de un acompañante, tal cual (con máscaras, puntos y espacios). */
export interface CompanionDraft {
  name: string;
  /** `DD/MM/AAAA`. */
  birthDate: string;
  documentType: DocumentType;
  documentNumber: string;
  phone: string;
  emergencyPhone: string;
}

/** El formulario de un acompañante sin tocar: cédula de ciudadanía elegida y todo vacío. */
export function emptyCompanionDraft(): CompanionDraft {
  return { name: '', birthDate: '', documentType: DocumentType.citizenId, documentNumber: '', phone: '', emergencyPhone: '' };
}

// ---------------------------------------------------------------------------------------------
// Nombre completo.
// ---------------------------------------------------------------------------------------------

/** Largo que acepta la BD para el nombre. */
export const FULL_NAME_MIN_LENGTH = 3;
export const FULL_NAME_MAX_LENGTH = 120;

/** Por qué un nombre no sirve: vacío, una sola palabra o fuera del largo. */
export type NameProblem = 'empty' | 'fullName' | 'length';

/** Como se guarda: sin espacios al borde ni repetidos («  Ana   Ruiz » → «Ana Ruiz»). */
export function normalizeFullName(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/** Qué le falta a [text] para ser un nombre completo (al menos dos palabras, de 3 a 120 caracteres); null si sirve. */
export function companionNameProblem(text: string): NameProblem | null {
  const name = normalizeFullName(text);
  if (name === '') return 'empty';
  if (!name.includes(' ')) return 'fullName';
  if (name.length < FULL_NAME_MIN_LENGTH || name.length > FULL_NAME_MAX_LENGTH) return 'length';
  return null;
}

// ---------------------------------------------------------------------------------------------
// Validación de un acompañante.
// ---------------------------------------------------------------------------------------------

/**
 * Los problemas de un acompañante por campo (solo los que tienen). `documentType` es de la edad: la
 * cédula de ciudadanía solo para mayores (`adultsOnly`) y el registro civil solo para menores
 * (`minorsOnly`).
 */
export interface CompanionProblems {
  name?: NameProblem;
  birthDate?: 'empty' | BirthDateProblem;
  documentType?: 'adultsOnly' | 'minorsOnly';
  documentNumber?: DocumentNumberProblem;
  phone?: 'empty' | 'invalid';
  emergencyPhone?: 'empty' | 'invalid';
}

export type CompanionResult = { ok: true; companion: Companion } | { ok: false; problems: CompanionProblems };

/** Un celular de contacto escrito: `empty` si no hay dígitos, `invalid` si no es colombiano ni internacional. */
function contactPhoneProblem(text: string): 'empty' | 'invalid' | null {
  const phone = normalizeContactPhone(text);
  if (phone === '') return 'empty';
  return isValidContactPhone(phone) ? null : 'invalid';
}

/**
 * Valida el formulario [draft] de un acompañante de una salida en [departure] (día de calendario,
 * medianoche local). «Menor de edad» es tener menos de 18 años ese día: el celular propio del menor es
 * opcional (el de emergencia no), y la cédula de ciudadanía no vale para un menor ni el registro civil
 * para un mayor. Sin una fecha de nacimiento válida no se juzga la edad. «Hoy» para la fecha de
 * nacimiento es el de Bogotá según [now].
 */
export function validateCompanion(draft: CompanionDraft, departure: Date, now: Date = new Date()): CompanionResult {
  const problems: CompanionProblems = {};

  const name = companionNameProblem(draft.name);
  if (name !== null) problems.name = name;

  const birth = parseBirthDate(draft.birthDate, now);
  if (!birth.ok) problems.birthDate = draft.birthDate.trim() === '' ? 'empty' : birth.problem;

  const minor = birth.ok ? isMinorOn(birth.date, departure) : null;
  if (minor !== null) {
    if (minor && draft.documentType === DocumentType.citizenId) problems.documentType = 'adultsOnly';
    if (!minor && draft.documentType === DocumentType.civilRegistry) problems.documentType = 'minorsOnly';
  }

  const documentNumber = documentNumberProblem(draft.documentType, draft.documentNumber);
  if (documentNumber !== null) problems.documentNumber = documentNumber;

  // El celular propio solo es opcional cuando se sabe que es menor: sin fecha válida se pide como a un mayor.
  const phone = contactPhoneProblem(draft.phone);
  if (phone === 'invalid' || (phone === 'empty' && minor !== true)) problems.phone = phone;

  const emergencyPhone = contactPhoneProblem(draft.emergencyPhone);
  if (emergencyPhone !== null) problems.emergencyPhone = emergencyPhone;

  if (Object.keys(problems).length > 0 || !birth.ok) return { ok: false, problems };
  return {
    ok: true,
    companion: {
      name: normalizeFullName(draft.name),
      birthDate: birth.date,
      documentType: draft.documentType,
      documentNumber: normalizeDocumentNumber(draft.documentNumber),
      phone: phone === 'empty' ? null : normalizeContactPhone(draft.phone),
      emergencyPhone: normalizeContactPhone(draft.emergencyPhone),
    },
  };
}
