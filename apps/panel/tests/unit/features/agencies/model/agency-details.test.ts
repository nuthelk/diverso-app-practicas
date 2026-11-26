import { describe, expect, it } from 'vitest';
import { agency } from '@tests/fixtures';
import {
  detailsFromAgency,
  normalizeAgencyDetails,
  validateAgencyDetails,
  type AgencyDetails,
} from '@/features/agencies/model/agency-details';

const details = (partial: Partial<AgencyDetails> = {}): AgencyDetails => ({
  nombre: 'Aventuras Antioquia',
  ciudad: 'Medellín',
  telefono: '3001234567',
  email: 'hola@aventuras.co',
  whatsapp: '',
  descripcion: '',
  ...partial,
});

const fields = (issues: { field: string }[]) => issues.map((f) => f.field);

describe('normalizarDatosAgencia', () => {
  it('recorta cada campo de texto', () => {
    expect(
      normalizeAgencyDetails(
        details({ nombre: '  Aventuras ', ciudad: ' Bogotá ', telefono: ' 300 ', email: ' a@b.co ', descripcion: '  Tours.  ' }),
      ),
    ).toEqual({ nombre: 'Aventuras', ciudad: 'Bogotá', telefono: '300', email: 'a@b.co', whatsapp: null, descripcion: 'Tours.' });
  });

  it('un WhatsApp vacío o de solo espacios es null (la columna lo admite); uno escrito se conserva recortado', () => {
    expect(normalizeAgencyDetails(details({ whatsapp: '' })).whatsapp).toBeNull();
    expect(normalizeAgencyDetails(details({ whatsapp: '   ' })).whatsapp).toBeNull();
    expect(normalizeAgencyDetails(details({ whatsapp: ' +573009876543 ' })).whatsapp).toBe('+573009876543');
  });

  it('una descripción vacía queda como texto vacío (la columna es not null)', () => {
    expect(normalizeAgencyDetails(details({ descripcion: '  ' })).descripcion).toBe('');
  });
});

describe('validarDatosAgencia', () => {
  it('datos completos: sin fallas', () => {
    expect(validateAgencyDetails(details())).toEqual([]);
  });

  it('cada campo obligatorio vacío falla con su mensaje y su frase para el resumen, en el orden del formulario', () => {
    const f = validateAgencyDetails(details({ nombre: ' ', ciudad: '', telefono: '  ', email: '' }));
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
    expect(validateAgencyDetails(details({ whatsapp: '', descripcion: '' }))).toEqual([]);
  });

  it('sin RNT ni matrícula (edición) no se validan', () => {
    expect(fields(validateAgencyDetails(details()))).not.toContain('rnt');
  });

  describe('con RNT y matrícula (registro)', () => {
    const registration = (partial: Record<string, string> = {}) => ({
      ...details(),
      numero_rnt: '85421',
      matricula_camara_comercio: '02345678-9',
      ...partial,
    });

    it('valores válidos: sin fallas', () => {
      expect(validateAgencyDetails(registration())).toEqual([]);
    });

    it.each(['abc', '123', '123456789', '12 34', ''])('el RNT «%s» falla con el mensaje del registro', (rnt) => {
      expect(validateAgencyDetails(registration({ numero_rnt: rnt }))).toEqual([
        {
          field: 'rnt',
          summary: 'el número de RNT',
          message: 'El número de RNT debe tener entre 4 y 8 dígitos, sin letras.',
        },
      ]);
    });

    it.each(['AB-123', '-1234', '12', ''])('la matrícula «%s» falla con el mensaje del registro', (m) => {
      expect(validateAgencyDetails(registration({ matricula_camara_comercio: m }))).toEqual([
        {
          field: 'registration',
          summary: 'la matrícula mercantil',
          message: 'La matrícula mercantil debe ser numérica (se admiten guiones).',
        },
      ]);
    });

    it('RNT y matrícula se evalúan recortados y quedan entre el nombre y la ciudad', () => {
      expect(validateAgencyDetails(registration({ numero_rnt: ' 85421 ', matricula_camara_comercio: ' 1234 ' }))).toEqual([]);
      expect(fields(validateAgencyDetails(registration({ nombre: '', numero_rnt: 'x', matricula_camara_comercio: 'x', ciudad: '' })))).toEqual([
        'name',
        'rnt',
        'registration',
        'city',
      ]);
    });
  });
});

describe('datosDeAgencia', () => {
  it('copia los seis datos editables de la agencia', () => {
    expect(detailsFromAgency(agency({ descripcion: 'Tours.', whatsapp: '300' }))).toEqual({
      nombre: 'Aventuras Antioquia',
      ciudad: 'Medellín',
      telefono: '3001234567',
      email: 'hola@aventuras.co',
      whatsapp: '300',
      descripcion: 'Tours.',
    });
  });

  it('los contactos null de la base pasan a texto vacío para el formulario', () => {
    expect(detailsFromAgency(agency({ telefono: null, email: null, whatsapp: null }))).toMatchObject({
      telefono: '',
      email: '',
      whatsapp: '',
    });
  });
});
