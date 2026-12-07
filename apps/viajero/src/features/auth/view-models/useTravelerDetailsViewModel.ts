import { useEffect, useRef, useState } from 'react';

import {
  DocumentType,
  documentNumberProblem,
  formatBirthDate,
  isValidContactPhone,
  isValidPhone,
  LABEL_DOCUMENT_TYPE,
  maskBirthDate,
  maskPhone,
  normalizeContactPhone,
  normalizeDocumentNumber,
  normalizePhone,
  parseBirthDate,
  valuesOf,
  type ProfileRepository,
  type Public,
} from '@/core';
import { loggableError } from '@/features/shared/error-message';
import {
  BIRTH_DATE_MESSAGES,
  CONTACT_PHONE_INVALID,
  DOCUMENT_INPUT,
  DOCUMENT_NUMBER_MESSAGES,
} from '@/features/shared/traveler-fields';
import { AppRoutes, isPaymentLocation, safeDestination } from '@/router';

/** El texto de `FinalDatos` (paso 2 del registro, o desde Perfil). */
export const DEFAULT_DETAILS_INTRO = 'Las agencias los necesitan para el seguro y la lista de viajeros de cada salida.';

/** Cuando el checkout los pide antes de pagar (OK-8). */
export const PAYMENT_DETAILS_INTRO =
  'Antes de pagar, completa tus datos: las agencias los necesitan para el seguro y la lista de viajeros.';

/**
 * Los tipos que ofrece «Completa tus datos» a quien compra: todos menos el registro civil, que es
 * solo para acompañantes menores de edad.
 */
export const BUYER_DOCUMENT_TYPES: readonly DocumentType[] = valuesOf(DocumentType).filter((t) => t !== DocumentType.civilRegistry);

const SAVE_ERROR = 'No pudimos guardar tus datos. Revisa tu conexión e intenta de nuevo.';

export interface TravelerDetailsErrors {
  birthDate: string | null;
  phone: string | null;
  emergencyPhone: string | null;
  documentNumber: string | null;
}

const NO_ERRORS: TravelerDetailsErrors = { birthDate: null, phone: null, emergencyPhone: null, documentNumber: null };

interface DetailsForm {
  birthDate: string;
  phone: string;
  emergencyPhone: string;
  documentType: DocumentType;
  documentNumber: string;
}

/** El aviso de cada campo (`null` si está bien); «hoy» para la fecha es el de Bogotá según [now]. */
function fieldErrors(form: DetailsForm, now: Date): TravelerDetailsErrors {
  const birth = parseBirthDate(form.birthDate, now);
  const phone = normalizePhone(form.phone);
  const emergencyPhone = normalizeContactPhone(form.emergencyPhone);
  const number = documentNumberProblem(form.documentType, form.documentNumber);
  return {
    birthDate:
      form.birthDate.trim() === '' ? 'Escribe tu fecha de nacimiento.' : birth.ok ? null : BIRTH_DATE_MESSAGES[birth.problem],
    phone: phone === '' ? 'Escribe tu celular.' : isValidPhone(phone) ? null : 'Escribe un celular de 10 dígitos que empiece por 3.',
    emergencyPhone:
      emergencyPhone === ''
        ? 'Escribe un celular de contacto de emergencia.'
        : isValidContactPhone(emergencyPhone)
          ? null
          : CONTACT_PHONE_INVALID,
    documentNumber: number === null ? null : DOCUMENT_NUMBER_MESSAGES[number],
  };
}

const hasErrors = (e: TravelerDetailsErrors) =>
  e.birthDate !== null || e.phone !== null || e.emergencyPhone !== null || e.documentNumber !== null;

/**
 * A dónde volver al guardar: [from] si el guard lo aceptaría (`safeDestination`) y no es esta misma
 * pantalla; si no, null (es el paso 2 del registro).
 */
function returnLocation(from: string | null): string | null {
  const safe = safeDestination(from);
  if (safe === null) return null;
  const path = safe.split(/[?#]/)[0];
  return path === AppRoutes.travelerDetails ? null : safe;
}

interface DetailsState extends DetailsForm {
  menuOpen: boolean;
  /** Ya se intentó guardar: los avisos se muestran (y se recalculan al escribir). */
  attempted: boolean;
  saving: boolean;
  /** Mensaje si el último guardado falló. */
  error: string | null;
  /** Ya se escribió o se eligió algo: lo que traiga [load] no lo pisa. */
  edited: boolean;
}

const initialState: DetailsState = {
  birthDate: '',
  phone: '',
  emergencyPhone: '',
  documentType: DocumentType.citizenId,
  documentNumber: '',
  menuOpen: false,
  attempted: false,
  saving: false,
  error: null,
  edited: false,
};

/**
 * ViewModel de «Completa tus datos» (`/registro/datos`, `FinalDatos`, T17): fecha de nacimiento con
 * máscara (D-i), celular, celular de contacto de emergencia (colombiano o internacional, sin máscara
 * porque puede ser de otro país), tipo de documento con su menú (teclado y placeholder según el tipo) y
 * número. Valida antes de enviar (`traveler-details` de `core`) y guarda con
 * `profiles.updateTravelerDetails`.
 *
 * [from] es el `desde` de la URL (contrato): con él la pantalla vuelve ahí al guardar (el checkout
 * que pidió los datos, OK-8); sin él es el paso 2 del registro, con «Completar después» (→
 * Explorar). No navega: avisa el destino con [onDone] y la vista navega. Un error al guardar o al
 * leer el perfil se registra sin datos del viajero (`loggableError`).
 */
export function useTravelerDetailsViewModel({
  profiles,
  from,
  onDone,
  clock = () => new Date(),
}: {
  profiles: Pick<Public<ProfileRepository>, 'current' | 'updateTravelerDetails'>;
  from: string | null;
  onDone: (destination: string) => void;
  clock?: () => Date;
}) {
  const [state, setState] = useState<DetailsState>(initialState);
  const latest = useRef<DetailsState>(initialState);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const update = (changes: Partial<DetailsState>) => {
    latest.current = { ...latest.current, ...changes };
    if (alive.current) setState(latest.current);
  };

  const returnsTo = returnLocation(from);
  const destination = returnsTo ?? AppRoutes.explore;

  /** Rellena con lo que el perfil ya tenga (si no se empezó a escribir). Si no se puede leer, quedan vacíos. */
  const load = async (): Promise<void> => {
    try {
      const profile = await profiles.current();
      if (latest.current.edited) return;
      update({
        birthDate: profile.birthDate === null ? '' : formatBirthDate(profile.birthDate),
        phone: maskPhone(profile.phone ?? ''),
        emergencyPhone: profile.emergencyPhone ?? '',
        documentType: profile.documentType ?? DocumentType.citizenId,
        documentNumber: profile.documentNumber ?? '',
      });
    } catch (e) {
      console.warn('TravelerDetailsViewModel.load:', loggableError(e));
    }
  };

  const edit = (changes: Partial<DetailsState>) => update({ ...changes, edited: true });
  const setBirthDate = (text: string) => edit({ birthDate: maskBirthDate(text) });
  const setPhone = (text: string) => edit({ phone: maskPhone(text) });
  const setEmergencyPhone = (text: string) => edit({ emergencyPhone: text });
  const setDocumentNumber = (text: string) => edit({ documentNumber: text });
  const setDocumentType = (type: DocumentType) => edit({ documentType: type, menuOpen: false });
  const toggleMenu = () => update({ menuOpen: !latest.current.menuOpen });
  const closeMenu = () => {
    if (latest.current.menuOpen) update({ menuOpen: false });
  };

  /** Guarda si todo está bien y avisa el destino: [from] si es seguro, si no Explorar. */
  const save = async (): Promise<void> => {
    const form = latest.current;
    if (form.saving) return;
    update({ attempted: true, menuOpen: false });
    const now = clock();
    if (hasErrors(fieldErrors(form, now))) return;
    const birth = parseBirthDate(form.birthDate, now);
    if (!birth.ok) return;
    update({ saving: true, error: null });
    try {
      await profiles.updateTravelerDetails({
        birthDate: birth.date,
        phone: normalizePhone(form.phone),
        emergencyPhone: normalizeContactPhone(form.emergencyPhone),
        documentType: form.documentType,
        documentNumber: normalizeDocumentNumber(form.documentNumber),
      });
    } catch (e) {
      console.warn('TravelerDetailsViewModel.save:', loggableError(e));
      update({ saving: false, error: SAVE_ERROR });
      return;
    }
    update({ saving: false });
    // Si la pantalla ya se cerró (atrás mientras guardaba), no se navega por encima de otra.
    if (alive.current) onDone(destination);
  };

  /** «Completar después» (solo en el registro): a Explorar sin guardar. Pagar los va a pedir (OK-8). */
  const skip = () => onDone(AppRoutes.explore);

  const input = DOCUMENT_INPUT[state.documentType];
  return {
    birthDate: state.birthDate,
    phone: state.phone,
    emergencyPhone: state.emergencyPhone,
    documentType: state.documentType,
    documentTypes: BUYER_DOCUMENT_TYPES,
    documentNumber: state.documentNumber,
    menuOpen: state.menuOpen,
    saving: state.saving,
    error: state.error,
    errors: state.attempted ? fieldErrors(state, clock()) : NO_ERRORS,
    documentLabel: LABEL_DOCUMENT_TYPE[state.documentType],
    documentPlaceholder: input.placeholder,
    documentKeyboard: input.keyboard,
    /** Sin `desde`: el paso 2 del registro («Paso 2 de 2» y «Completar después»). */
    isSignUpStep: returnsTo === null,
    /** A dónde lleva guardar (y «Volver» si no hay historial): `desde` si es seguro, si no Explorar. */
    destination,
    intro: returnsTo !== null && isPaymentLocation(returnsTo) ? PAYMENT_DETAILS_INTRO : DEFAULT_DETAILS_INTRO,
    load,
    setBirthDate,
    setPhone,
    setEmergencyPhone,
    setDocumentType,
    setDocumentNumber,
    toggleMenu,
    closeMenu,
    save,
    skip,
  };
}
