import { DocumentType } from './enums';
import { todayInBogota } from '../utils/bogota-time';
import { daysInMonth } from '../utils/calendar';
import { localDate } from '../utils/dates';

/**
 * Datos del viajero que piden las agencias para el seguro y la lista de viajeros de cada salida
 * («Completa tus datos», T17). Son obligatorios para pagar (OK-8). Los valores ya vienen
 * validados y normalizados con las reglas de este archivo.
 */
export interface TravelerDetails {
  /** Medianoche local del día de nacimiento. */
  birthDate: Date;
  /** Celular colombiano de 10 dígitos, sin el +57 (como se guarda `telefono`). */
  phone: string;
  /** Celular de contacto de emergencia (`celular_emergencia`): colombiano de 10 dígitos o internacional con `+`. */
  emergencyPhone: string;
  documentType: DocumentType;
  /** Sin puntos, espacios ni guiones y en mayúsculas (`normalizeDocumentNumber`). */
  documentNumber: string;
}

// ---------------------------------------------------------------------------------------------
// Fecha de nacimiento: campo con máscara `DD/MM/AAAA` (D-i).
// ---------------------------------------------------------------------------------------------

/** Nadie nació antes (el `check` de la BD es `fecha_nacimiento >= '1900-01-01'`). */
export const BIRTH_DATE_MIN_YEAR = 1900;

/**
 * Por qué una fecha escrita no sirve: incompleta o con otro formato, un día que no existe (31/02),
 * futura (en hora de Bogotá) o anterior a [BIRTH_DATE_MIN_YEAR].
 */
export type BirthDateProblem = 'incomplete' | 'nonexistent' | 'future' | 'tooEarly';

export type BirthDateResult = { ok: true; date: Date } | { ok: false; problem: BirthDateProblem };

const BIRTH_DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/**
 * Lee la fecha escrita como `DD/MM/AAAA`. Hoy es válida (no es futura); mañana no. «Hoy» es el
 * de Bogotá según [now], no el del teléfono ni el UTC, como el trigger de la BD.
 */
export function parseBirthDate(text: string, now: Date = new Date()): BirthDateResult {
  const match = BIRTH_DATE_PATTERN.exec(text.trim());
  if (match === null) return { ok: false, problem: 'incomplete' };
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return { ok: false, problem: 'nonexistent' };
  if (year < BIRTH_DATE_MIN_YEAR) return { ok: false, problem: 'tooEarly' };
  const date = localDate(year, month, day);
  if (date.getTime() > todayInBogota(now).getTime()) return { ok: false, problem: 'future' };
  return { ok: true, date };
}

/** Las mismas reglas sobre una fecha ya leída: desde [BIRTH_DATE_MIN_YEAR] y no futura en Bogotá. */
export function isValidBirthDate(date: Date, now: Date = new Date()): boolean {
  return date.getFullYear() >= BIRTH_DATE_MIN_YEAR && date.getTime() <= todayInBogota(now).getTime();
}

/**
 * Los años que acepta [isValidBirthDate]: del de hoy en Bogotá (según [now]) hasta [BIRTH_DATE_MIN_YEAR],
 * del más nuevo al más viejo.
 */
export function birthDateYears(now: Date = new Date()): number[] {
  const newest = todayInBogota(now).getFullYear();
  return Array.from({ length: newest - BIRTH_DATE_MIN_YEAR + 1 }, (_, i) => newest - i);
}

/**
 * Máscara del campo: solo dígitos (máximo 8) con las barras en su lugar. Nunca deja una barra al
 * final, así borrar el dígito que sigue a una barra también la borra.
 */
export function maskBirthDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** Una fecha guardada escrita con la máscara (`07/04/1998`). */
export function formatBirthDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${String(date.getFullYear()).padStart(4, '0')}`;
}

// ---------------------------------------------------------------------------------------------
// Mayoría de edad.
// ---------------------------------------------------------------------------------------------

/** Se es mayor de edad desde los 18 años cumplidos. */
export const ADULT_AGE = 18;

/**
 * ¿Tiene menos de [ADULT_AGE] años el día [departure]? Se cuenta a la fecha de la SALIDA (no a la de
 * hoy): quien cumple 18 ese día ya es mayor. Ambas son días de calendario (medianoche local, como las
 * `date` de Postgres). Quien nació un 29 de febrero cumple el 1 de marzo en un año que no es bisiesto.
 */
export function isMinorOn(birthDate: Date, departure: Date): boolean {
  const years = departure.getFullYear() - birthDate.getFullYear();
  const birthdayPassed =
    departure.getMonth() > birthDate.getMonth() ||
    (departure.getMonth() === birthDate.getMonth() && departure.getDate() >= birthDate.getDate());
  return (birthdayPassed ? years : years - 1) < ADULT_AGE;
}

// ---------------------------------------------------------------------------------------------
// Número de documento.
// ---------------------------------------------------------------------------------------------

/** Largo que acepta la BD (`profiles_numero_documento_formato`: `^[A-Z0-9]{4,20}$`). */
export const DOCUMENT_NUMBER_MIN_LENGTH = 4;
export const DOCUMENT_NUMBER_MAX_LENGTH = 20;

/** Por qué un número no sirve: vacío, letras en un documento numérico, otros signos o el largo. */
export type DocumentNumberProblem = 'empty' | 'digitsOnly' | 'alphanumericOnly' | 'length';

/** Las cédulas, la tarjeta de identidad y el PPT llevan solo dígitos; el pasaporte, letras y números. */
export function isNumericDocument(type: DocumentType): boolean {
  return type !== DocumentType.passport;
}

/** Como se guarda: sin puntos, espacios ni guiones, y en mayúsculas («1.000.234» → «1000234»). */
export function normalizeDocumentNumber(text: string): string {
  return text.replace(/[\s.-]/g, '').toUpperCase();
}

/** Qué le falta a [text] (se normaliza antes) para ser un número de [type]; null si sirve. */
export function documentNumberProblem(type: DocumentType, text: string): DocumentNumberProblem | null {
  const number = normalizeDocumentNumber(text);
  if (number === '') return 'empty';
  if (isNumericDocument(type) ? !/^\d+$/.test(number) : !/^[A-Z0-9]+$/.test(number)) {
    return isNumericDocument(type) ? 'digitsOnly' : 'alphanumericOnly';
  }
  if (number.length < DOCUMENT_NUMBER_MIN_LENGTH || number.length > DOCUMENT_NUMBER_MAX_LENGTH) return 'length';
  return null;
}

// ---------------------------------------------------------------------------------------------
// Celular (el campo lleva el prefijo «+57» fijo).
// ---------------------------------------------------------------------------------------------

/** Solo los dígitos; si se pegó con el indicativo (57 + 10 dígitos), sin él. */
export function normalizePhone(text: string): string {
  const digits = text.replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('57') ? digits.slice(2) : digits;
}

/** Un celular colombiano: 10 dígitos que empiezan por 3. */
export function isValidPhone(phone: string): boolean {
  return /^3\d{9}$/.test(phone);
}

// ---------------------------------------------------------------------------------------------
// Celular de contacto (acompañantes y emergencia): colombiano o internacional.
// ---------------------------------------------------------------------------------------------

/**
 * Como se guarda un celular de contacto: el colombiano en 10 dígitos (con o sin el 57 y el +) y el
 * internacional con «+» y solo dígitos. Sin dígitos queda vacío.
 */
export function normalizeContactPhone(text: string): string {
  const trimmed = text.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (digits === '') return '';
  if (!trimmed.startsWith('+')) return normalizePhone(trimmed);
  return /^573\d{9}$/.test(digits) ? digits.slice(2) : `+${digits}`;
}

/** Un celular de contacto ya normalizado: colombiano (`3` + 9 dígitos) o internacional (`+`, 8 a 15 dígitos sin 0 inicial). */
export function isValidContactPhone(phone: string): boolean {
  return isValidPhone(phone) || /^\+[1-9]\d{7,14}$/.test(phone);
}

/** Máscara del campo, agrupada como el placeholder «300 000 0000» (máximo 10 dígitos). */
export function maskPhone(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 10);
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter((part) => part !== '').join(' ');
}
