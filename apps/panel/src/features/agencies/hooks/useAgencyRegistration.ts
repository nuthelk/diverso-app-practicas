import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { recordConsent } from '@/features/legal/api/legal.api';
import { registerAgency } from '../api/agencies.api';
import { normalizeAgencyDetails, validateAgencyDetails } from '../model/agency-details';

/** Lo que se escribe en el registro (texto, tal cual). */
export interface RegistrationFields {
  name: string;
  rntNumber: string;
  registration: string;
  city: string;
  phone: string;
  email: string;
  whatsapp: string;
  description: string;
}

/**
 * El registro de la agencia: los campos, las dos autorizaciones, qué falta para enviar y el envío (primero las
 * autorizaciones, luego la agencia). Al terminar lleva al resumen.
 */
export function useAgencyRegistration() {
  const navigate = useNavigate();
  const [fields, setFields] = useState<RegistrationFields>({
    name: '',
    rntNumber: '',
    registration: '',
    city: 'Medellín',
    phone: '',
    email: '',
    whatsapp: '',
    description: '',
  });
  const [acceptsPrivacy, setAcceptsPrivacy] = useState(false);
  const [acceptsTerms, setAcceptsTerms] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  /** Cambia un campo (el `onChange` de su input controlado). */
  const change = (field: keyof RegistrationFields, value: string) => setFields((c) => ({ ...c, [field]: value }));

  const { name, rntNumber, registration, city, phone, email, whatsapp, description } = fields;

  /** Lo que falta para enviar: los datos con las reglas compartidas, y las dos autorizaciones (solo de este formulario). */
  const rules: { field: string; summary: string; message: string }[] = [
    ...validateAgencyDetails({
      nombre: name,
      ciudad: city,
      telefono: phone,
      email,
      whatsapp,
      descripcion: description,
      numero_rnt: rntNumber,
      matricula_camara_comercio: registration,
    }),
    ...(acceptsPrivacy
      ? []
      : [
          {
            field: 'privacy',
            summary: 'la autorización de datos',
            message: 'Marca la autorización de datos para poder registrarte.',
          },
        ]),
    ...(acceptsTerms
      ? []
      : [
          {
            field: 'terms',
            summary: 'los términos y condiciones',
            message: 'Acepta los términos y condiciones para poder registrarte.',
          },
        ]),
  ];
  /** Sin intento de envío no se marca nada; después se actualiza al corregir cada campo. */
  const issues = attempted ? rules : [];
  const errorFor = (field: string) => issues.find((f) => f.field === field)?.message;
  const missing = new Intl.ListFormat('es', { type: 'conjunction' }).format(issues.map((f) => f.summary));

  const afterRender = useAfterRender();

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAttempted(true);
    // `issues` todavía es la del dibujo anterior (sin intento, vacía): se decide con las reglas.
    if (rules.length > 0) {
      // Ya dibujados como inválidos, el foco va al primer campo por corregir.
      afterRender(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setSaving(true);
    setError('');
    try {
      // Primero la autorización: es requisito previo al tratamiento.
      await recordConsent('tratamiento_datos');
      await recordConsent('terminos_agencia');
      const details = normalizeAgencyDetails({ nombre: name, ciudad: city, telefono: phone, email, whatsapp, descripcion: description });
      await registerAgency({
        ...details,
        numero_rnt: rntNumber.trim(),
        matricula_camara_comercio: registration.trim(),
        whatsapp: details.whatsapp ?? '', // el registro guarda vacío (no null), como siempre
      });
      notify('Agencia registrada. Te avisaremos cuando quede verificada.');
      navigate('/dashboard');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return {
    fields,
    change,
    acceptsPrivacy,
    setAcceptsPrivacy,
    acceptsTerms,
    setAcceptsTerms,
    saving,
    error,
    issues,
    errorFor,
    missing,
    form,
    save,
  };
}
