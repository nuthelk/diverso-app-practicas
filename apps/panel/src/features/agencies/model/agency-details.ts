/**
 * Los datos de contacto de la agencia y sus reglas: la misma fuente para el registro (OnboardingPage) y para editarlos
 * en el perfil (AgencyProfilePage). Lo que escribe la persona es texto; `normalizeAgencyDetails` lo deja como lo guarda
 * la base y `validateAgencyDetails` dice qué falta, con el mensaje de cada campo.
 */

/** Lo que se escribe en el formulario (texto, tal cual). */
export interface AgencyDetails {
  name: string;
  city: string;
  phone: string;
  email: string;
  whatsapp: string;
  description: string;
}

/** Lo que se guarda: recortado, y sin WhatsApp (null) cuando no se escribió. */
export interface SavableAgencyDetails extends Omit<AgencyDetails, 'whatsapp'> {
  whatsapp: string | null;
}

/** El registro suma los datos que respaldan el sello de verificación; el perfil no los edita. */
export interface RegistrationDetails extends AgencyDetails {
  rntNumber: string;
  registration: string;
}

/** Un campo que no cumple: `summary` completa «falta completar…» y `message` sale junto al campo. */
export interface FieldIssue {
  field: 'name' | 'rnt' | 'registration' | 'city' | 'phone' | 'email';
  summary: string;
  message: string;
}

export function normalizeAgencyDetails(d: AgencyDetails): SavableAgencyDetails {
  return {
    name: d.name.trim(),
    city: d.city.trim(),
    phone: d.phone.trim(),
    email: d.email.trim(),
    whatsapp: d.whatsapp.trim() || null,
    description: d.description.trim(),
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
    { field: 'name', ok: d.name.trim() !== '', summary: 'el nombre de la agencia', message: 'Escribe el nombre de la agencia.' },
    ...(d.rntNumber === undefined
      ? []
      : [
          {
            field: 'rnt' as const,
            ok: RNT.test(d.rntNumber.trim()),
            summary: 'el número de RNT',
            message: 'El número de RNT debe tener entre 4 y 8 dígitos, sin letras.',
          },
        ]),
    ...(d.registration === undefined
      ? []
      : [
          {
            field: 'registration' as const,
            ok: REGISTRATION.test(d.registration.trim()),
            summary: 'la matrícula mercantil',
            message: 'La matrícula mercantil debe ser numérica (se admiten guiones).',
          },
        ]),
    { field: 'city', ok: d.city.trim() !== '', summary: 'la ciudad', message: 'Escribe la ciudad.' },
    { field: 'phone', ok: d.phone.trim() !== '', summary: 'el teléfono', message: 'Escribe un teléfono de contacto.' },
    {
      field: 'email',
      ok: EMAIL.test(d.email.trim()),
      summary: 'el correo de contacto',
      message: 'Escribe un correo válido, por ejemplo hola@tuagencia.co.',
    },
  ];
  return rules.filter((r) => !r.ok).map(({ field, summary, message }) => ({ field, summary, message }));
}
