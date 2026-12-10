import {
  DOCUMENT_NUMBER_MAX_LENGTH,
  DOCUMENT_NUMBER_MIN_LENGTH,
  type BirthDateProblem,
  type DocumentNumberProblem,
  type DocumentType,
} from '@/core';

/**
 * Lo que comparten los formularios de datos de viajero: «Completa tus datos» (quien compra) y «Tus
 * acompañantes» del checkout. Textos y teclados de los campos; las reglas están en `core`.
 */

/** Teclado del número según el tipo: las cédulas, la TI, el PPT y el registro civil son solo dígitos; el pasaporte lleva letras. */
export type DocumentKeyboard = 'number-pad' | 'default';

/** Teclado del número por tipo (el script de `FinalDatos`). */
export const DOCUMENT_INPUT: Record<DocumentType, { keyboard: DocumentKeyboard }> = {
  cc: { keyboard: 'number-pad' },
  ce: { keyboard: 'number-pad' },
  ti: { keyboard: 'number-pad' },
  pasaporte: { keyboard: 'default' },
  ppt: { keyboard: 'number-pad' },
  rc: { keyboard: 'number-pad' },
};

export const BIRTH_DATE_MESSAGES: Record<BirthDateProblem, string> = {
  incomplete: 'Escribe la fecha como DD/MM/AAAA.',
  nonexistent: 'Esa fecha no existe. Revisa el día y el mes.',
  future: 'La fecha de nacimiento no puede ser futura.',
  tooEarly: 'Revisa el año: debe ser 1900 o posterior.',
};

export const DOCUMENT_NUMBER_MESSAGES: Record<DocumentNumberProblem, string> = {
  empty: 'Escribe el número de documento.',
  digitsOnly: 'Este documento solo lleva números.',
  alphanumericOnly: 'El pasaporte solo lleva letras y números.',
  length: `Revisa el número: debe tener entre ${DOCUMENT_NUMBER_MIN_LENGTH} y ${DOCUMENT_NUMBER_MAX_LENGTH} caracteres.`,
};

/** El celular de contacto (emergencia y acompañantes) que no es colombiano ni internacional. */
export const CONTACT_PHONE_INVALID = 'Escribe un celular de 10 dígitos que empiece por 3, o uno internacional que empiece por +.';
