/**
 * Los datos de contacto de la agencia y sus reglas: la misma fuente para el registro (OnboardingPage) y para editarlos
 * en el perfil (AgencyProfilePage). Lo que escribe la persona es texto; `normalizeAgencyDetails` lo deja como lo guarda
 * la base y `validateAgencyDetails` dice qué falta, con el mensaje de cada campo.
 */

import type { Agency } from './agency';

/** Lo que se escribe en el formulario (texto, tal cual). */
export interface AgencyDetails {
  nombre: string;
  ciudad: string;
  telefono: string;
  email: string;
  whatsapp: string;
  descripcion: string;
}

/** Lo que se guarda: recortado, y sin WhatsApp (null) cuando no se escribió. */
export interface SavableAgencyDetails extends Omit<AgencyDetails, 'whatsapp'> {
  whatsapp: string | null;
}

/** El registro suma los datos que respaldan el sello de verificación; el perfil no los edita. */
export interface RegistrationDetails extends AgencyDetails {
  numero_rnt: string;
  matricula_camara_comercio: string;
}

/** Los datos editables de una agencia como texto de formulario (los contactos que la base deja en null, vacíos). */
export function detailsFromAgency(a: Pick<Agency, keyof AgencyDetails>): AgencyDetails {
  return {
    nombre: a.nombre,
    ciudad: a.ciudad,
    telefono: a.telefono ?? '',
    email: a.email ?? '',
    whatsapp: a.whatsapp ?? '',
    descripcion: a.descripcion,
  };
}

/** Un campo que no cumple: `summary` completa «falta completar…» y `message` sale junto al campo. */
export interface FieldIssue {
  field: 'name' | 'rnt' | 'registration' | 'city' | 'phone' | 'email';
  summary: string;
  message: string;
}

export function normalizeAgencyDetails(d: AgencyDetails): SavableAgencyDetails {
  return {
    nombre: d.nombre.trim(),
    ciudad: d.ciudad.trim(),
    telefono: d.telefono.trim(),
    email: d.email.trim(),
    whatsapp: d.whatsapp.trim() || null,
    descripcion: d.descripcion.trim(),
  };
}

// Mismas reglas que las restricciones CHECK de la base de datos.
const RNT = /^[0-9]{4,8}$/;
const REGISTRATION = /^[0-9][0-9 -]{3,19}$/;
const EMAIL = /^\S+@\S+\.\S+$/;

/**
 * Fallas de los datos, en el orden del formulario. El RNT y la matrícula solo se revisan si vienen (registro): al
 * editar el perfil no se envían y la base los trata como protegidos.
 */
export function validateAgencyDetails(d: AgencyDetails & Partial<RegistrationDetails>): FieldIssue[] {
  const rules: (FieldIssue & { ok: boolean })[] = [
    { field: 'name', ok: d.nombre.trim() !== '', summary: 'el nombre de la agencia', message: 'Escribe el nombre de la agencia.' },
    ...(d.numero_rnt === undefined
      ? []
      : [
          {
            field: 'rnt' as const,
            ok: RNT.test(d.numero_rnt.trim()),
            summary: 'el número de RNT',
            message: 'El número de RNT debe tener entre 4 y 8 dígitos, sin letras.',
          },
        ]),
    ...(d.matricula_camara_comercio === undefined
      ? []
      : [
          {
            field: 'registration' as const,
            ok: REGISTRATION.test(d.matricula_camara_comercio.trim()),
            summary: 'la matrícula mercantil',
            message: 'La matrícula mercantil debe ser numérica (se admiten guiones).',
          },
        ]),
    { field: 'city', ok: d.ciudad.trim() !== '', summary: 'la ciudad', message: 'Escribe la ciudad.' },
    { field: 'phone', ok: d.telefono.trim() !== '', summary: 'el teléfono', message: 'Escribe un teléfono de contacto.' },
    {
      field: 'email',
      ok: EMAIL.test(d.email.trim()),
      summary: 'el correo de contacto',
      message: 'Escribe un correo válido, por ejemplo hola@tuagencia.co.',
    },
  ];
  return rules.filter((r) => !r.ok).map(({ field, summary, message }) => ({ field, summary, message }));
}
