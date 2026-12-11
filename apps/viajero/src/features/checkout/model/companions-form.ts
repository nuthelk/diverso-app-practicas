import {
  emptyCompanionDraft,
  maskBirthDate,
  validateCompanion,
  type Companion,
  type CompanionDraft,
  type CompanionProblems,
  type DocumentType,
} from '@/core';
import { BIRTH_DATE_MESSAGES, CONTACT_PHONE_INVALID, DOCUMENT_NUMBER_MESSAGES } from '@/features/shared/model/traveler-fields';

/** Los campos de texto del formulario de un acompañante (el tipo de documento se elige en su menú). */
export type CompanionField = 'name' | 'birthDate' | 'documentNumber' | 'phone' | 'emergencyPhone';

/** El aviso de cada campo de un acompañante (`null` si está bien o aún no se intentó pagar). */
export interface CompanionMessages {
  name: string | null;
  birthDate: string | null;
  documentType: string | null;
  documentNumber: string | null;
  phone: string | null;
  emergencyPhone: string | null;
}

export const NO_COMPANION_MESSAGES: CompanionMessages = {
  name: null,
  birthDate: null,
  documentType: null,
  documentNumber: null,
  phone: null,
  emergencyPhone: null,
};

/** La declaración que acompaña los datos de los acompañantes (contrato: se guarda como `autorizacion_acompanantes_at`). */
export const COMPANIONS_DECLARATION =
  'Declaro que mis acompañantes me autorizaron a compartir sus datos con Diverso y con la agencia de este plan para el viaje y el seguro, o que soy su madre, padre o representante legal si son menores de edad.';

export const DECLARATION_REQUIRED = 'Marca la declaración para continuar.';
export const COMPANIONS_INCOMPLETE = 'Revisa los datos de tus acompañantes y marca la declaración antes de pagar.';

/** Lo que se escribió en los formularios de los acompañantes y la declaración. */
export interface CompanionsForm {
  /**
   * Un borrador por acompañante, por orden. Pueden sobrar al final (se bajó el número de personas): se
   * conservan por si se vuelve a subir, pero no se muestran ni se envían.
   */
  drafts: CompanionDraft[];
  /** La casilla «Declaro que mis acompañantes me autorizaron…». */
  authorization: boolean;
  /** Ya se intentó pagar con datos incompletos: los avisos se muestran (y se recalculan al escribir). */
  attempted: boolean;
  /** Cuántos intentos de pagar fallaron por esto (la vista lleva al formulario cada vez). */
  attempts: number;
  /** El acompañante cuyo menú de tipo de documento está abierto (solo uno a la vez). */
  menuOpen: number | null;
}

export const initialCompanionsForm: CompanionsForm = { drafts: [], authorization: false, attempted: false, attempts: 0, menuOpen: null };

/** El borrador del acompañante [index] (vacío si todavía no se tocó). */
export const draftAt = (form: CompanionsForm, index: number): CompanionDraft => form.drafts[index] ?? emptyCompanionDraft();

/** Copia de [form] con [changes] en el borrador de [index]. */
function withDraft(form: CompanionsForm, index: number, changes: Partial<CompanionDraft>): CompanionsForm {
  const drafts = Array.from({ length: Math.max(form.drafts.length, index + 1) }, (_, i) => draftAt(form, i));
  drafts[index] = { ...drafts[index]!, ...changes };
  return { ...form, drafts };
}

/** Escribe [text] en un campo; la fecha lleva su máscara `DD/MM/AAAA` y lo demás se deja como se escribe. */
export function setCompanionField(form: CompanionsForm, index: number, field: CompanionField, text: string): CompanionsForm {
  return withDraft(form, index, { [field]: field === 'birthDate' ? maskBirthDate(text) : text });
}

/** Elige el tipo de documento de un acompañante y cierra su menú. */
export function setCompanionDocumentType(form: CompanionsForm, index: number, type: DocumentType): CompanionsForm {
  return { ...withDraft(form, index, { documentType: type }), menuOpen: null };
}

/** Los avisos en español de los problemas de un acompañante. */
export function companionMessages(problems: CompanionProblems): CompanionMessages {
  return {
    name: problems.name === undefined ? null : NAME_MESSAGES[problems.name],
    birthDate:
      problems.birthDate === undefined
        ? null
        : problems.birthDate === 'empty'
          ? 'Escribe la fecha de nacimiento.'
          : BIRTH_DATE_MESSAGES[problems.birthDate],
    documentType: problems.documentType === undefined ? null : DOCUMENT_TYPE_MESSAGES[problems.documentType],
    documentNumber: problems.documentNumber === undefined ? null : DOCUMENT_NUMBER_MESSAGES[problems.documentNumber],
    phone: problems.phone === undefined ? null : problems.phone === 'empty' ? 'Escribe el celular.' : CONTACT_PHONE_INVALID,
    emergencyPhone:
      problems.emergencyPhone === undefined
        ? null
        : problems.emergencyPhone === 'empty'
          ? 'Escribe un celular de contacto de emergencia.'
          : CONTACT_PHONE_INVALID,
  };
}

const NAME_MESSAGES = {
  empty: 'Escribe el nombre completo.',
  fullName: 'Escribe nombre y apellido.',
  length: 'El nombre debe tener entre 3 y 120 caracteres.',
} as const;

const DOCUMENT_TYPE_MESSAGES = {
  adultsOnly: 'La cédula de ciudadanía es solo para mayores de edad. Para un menor usa tarjeta de identidad o registro civil.',
  minorsOnly: 'El registro civil es solo para menores de edad.',
} as const;

/** Los avisos de los primeros [count] acompañantes de [form] en una salida en [departure]; vacíos antes del primer intento. */
export function companionsMessages(form: CompanionsForm, count: number, departure: Date, now: Date): CompanionMessages[] {
  return Array.from({ length: count }, (_, i) => {
    if (!form.attempted) return NO_COMPANION_MESSAGES;
    const result = validateCompanion(draftAt(form, i), departure, now);
    return result.ok ? NO_COMPANION_MESSAGES : companionMessages(result.problems);
  });
}

/** Los acompañantes ya normalizados y listos para guardar, o `ok: false` si algún formulario o la declaración no cumplen. */
export type CompanionsReview = { ok: true; companions: Companion[] } | { ok: false };

/**
 * Revisa los primeros [count] acompañantes de [form] (los demás borradores se ignoran) en una salida en
 * [departure], y la declaración. Con [count] = 0 (una sola persona) no hay nada que pedir.
 */
export function reviewCompanions(form: CompanionsForm, count: number, departure: Date, now: Date): CompanionsReview {
  if (count === 0) return { ok: true, companions: [] };
  if (!form.authorization) return { ok: false };
  const companions: Companion[] = [];
  for (let i = 0; i < count; i++) {
    const result = validateCompanion(draftAt(form, i), departure, now);
    if (!result.ok) return { ok: false };
    companions.push(result.companion);
  }
  return { ok: true, companions };
}
