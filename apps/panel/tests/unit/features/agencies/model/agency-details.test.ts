import { describe, expect, it } from 'vitest';
import {
  normalizeAgencyDetails,
  validateAgencyDetails,
  type AgencyDetails,
  type RegistrationDetails,
} from '@/features/agencies/model/agency-details';

const details = (partial: Partial<AgencyDetails> = {}): AgencyDetails => ({
  name: 'Aventuras Antioquia',
  city: 'Medellín',
  phone: '3001234567',
  email: 'hola@aventuras.co',
  whatsapp: '',
  description: '',
  ...partial,
});

const fields = (issues: { field: string }[]) => issues.map((f) => f.field);

describe('normalizarDatosAgencia', () => {
  it('recorta cada campo de texto', () => {
    expect(
      normalizeAgencyDetails(
        details({ name: '  Aventuras ', city: ' Bogotá ', phone: ' 300 ', email: ' a@b.co ', description: '  Tours.  ' }),
      ),
    ).toEqual({ name: 'Aventuras', city: 'Bogotá', phone: '300', email: 'a@b.co', whatsapp: null, description: 'Tours.' });
  });

  it('un WhatsApp vacío o de solo espacios es null (la columna lo admite); uno escrito se conserva recortado', () => {
    expect(normalizeAgencyDetails(details({ whatsapp: '' })).whatsapp).toBeNull();
    expect(normalizeAgencyDetails(details({ whatsapp: '   ' })).whatsapp).toBeNull();
    expect(normalizeAgencyDetails(details({ whatsapp: ' +573009876543 ' })).whatsapp).toBe('+573009876543');
  });

  it('una descripción vacía queda como texto vacío (la columna es not null)', () => {
    expect(normalizeAgencyDetails(details({ description: '  ' })).description).toBe('');
  });
});

describe('validarDatosAgencia', () => {
  it('datos completos: sin fallas', () => {
    expect(validateAgencyDetails(details())).toEqual([]);
  });

  it('cada campo obligatorio vacío falla con su mensaje y su frase para el resumen, en el orden del formulario', () => {
    const f = validateAgencyDetails(details({ name: ' ', city: '', phone: '  ', email: '' }));
    expect(f).toEqual([
      { field: 'name', summary: 'el nombre de la agencia', message: 'Escribe el nombre de la agencia.' },
      { field: 'city', summary: 'la ciudad', message: 'Escribe la ciudad.' },
      { field: 'phone', summary: 'el teléfono', message: 'Escribe un teléfono de contacto.' },
      {
        field: 'email',
        summary: 'el correo de contacto',
        message: 'Escribe un correo válido, por ejemplo hola@tuagencia.co.',
      },
    ]);
  });

  it.each(['sin-arroba.co', 'a@b', 'a b@c.co', '@c.co'])('el correo «%s» no es válido', (email) => {
    expect(fields(validateAgencyDetails(details({ email })))).toEqual(['email']);
  });

  it('WhatsApp y descripción son opcionales: vacíos no fallan', () => {
    expect(validateAgencyDetails(details({ whatsapp: '', description: '' }))).toEqual([]);
  });

  it('sin RNT ni matrícula (edición) no se validan', () => {
    expect(fields(validateAgencyDetails(details()))).not.toContain('rnt');
  });

  describe('con RNT y matrícula (registro)', () => {
    const registration = (partial: Partial<RegistrationDetails> = {}): RegistrationDetails => ({
      ...details(),
      rntNumber: '85421',
      registration: '02345678-9',
      ...partial,
    });

    it('valores válidos: sin fallas', () => {
      expect(validateAgencyDetails(registration())).toEqual([]);
    });

    it.each(['abc', '123', '123456789', '12 34', ''])('el RNT «%s» falla con el mensaje del registro', (rnt) => {
      expect(validateAgencyDetails(registration({ rntNumber: rnt }))).toEqual([
        {
          field: 'rnt',
          summary: 'el número de RNT',
          message: 'El número de RNT debe tener entre 4 y 8 dígitos, sin letras.',
        },
      ]);
    });

    it.each(['AB-123', '-1234', '12', ''])('la matrícula «%s» falla con el mensaje del registro', (m) => {
      expect(validateAgencyDetails(registration({ registration: m }))).toEqual([
        {
          field: 'registration',
          summary: 'la matrícula mercantil',
          message: 'La matrícula mercantil debe ser numérica (se admiten guiones).',
        },
      ]);
    });

    it('RNT y matrícula se evalúan recortados y quedan entre el nombre y la ciudad', () => {
      expect(validateAgencyDetails(registration({ rntNumber: ' 85421 ', registration: ' 1234 ' }))).toEqual([]);
      expect(fields(validateAgencyDetails(registration({ name: '', rntNumber: 'x', registration: 'x', city: '' })))).toEqual([
        'name',
        'rnt',
        'registration',
        'city',
      ]);
    });
  });
});
