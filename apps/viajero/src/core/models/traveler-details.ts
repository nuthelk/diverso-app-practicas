import { DocumentType } from './enums';
import { todayInBogota } from '../utils/bogota-time';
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

/** Días del mes [month] (1–12) de [year]. */
function daysInMonth(year: number, month: number): number {
  return localDate(year, month + 1, 0).getDate();
}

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

export function isValidDocumentNumber(type: DocumentType, text: string): boolean {
  return documentNumberProblem(type, text) === null;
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

/** Máscara del campo, agrupada como el placeholder «300 000 0000» (máximo 10 dígitos). */
export function maskPhone(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 10);
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter((part) => part !== '').join(' ');
}
