import { describe, expect, it } from 'vitest';
import { agency } from '@tests/fixtures';
import { detailsFromAgency, detailsToRow, registrationToRow } from '@/features/agencies/api/agency-row';

describe('datosDeAgencia', () => {
  it('copia los seis datos editables de la agencia', () => {
    expect(detailsFromAgency(agency({ descripcion: 'Tours.', whatsapp: '300' }))).toEqual({
      name: 'Aventuras Antioquia',
      city: 'Medellín',
      phone: '3001234567',
      email: 'hola@aventuras.co',
      whatsapp: '300',
      description: 'Tours.',
    });
  });

  it('los contactos null de la base pasan a texto vacío para el formulario', () => {
    expect(detailsFromAgency(agency({ telefono: null, email: null, whatsapp: null }))).toMatchObject({
      phone: '',
      email: '',
      whatsapp: '',
    });
  });
});

describe('datos de la agencia → columnas', () => {
  const details = {
    name: 'Aventuras Antioquia',
    city: 'Medellín',
    phone: '3001234567',
    email: 'hola@aventuras.co',
    whatsapp: null,
    description: 'Tours.',
  };

  it('el perfil escribe las seis columnas de contacto', () => {
    expect(detailsToRow(details)).toEqual({
      nombre: 'Aventuras Antioquia',
      descripcion: 'Tours.',
      ciudad: 'Medellín',
      telefono: '3001234567',
      email: 'hola@aventuras.co',
      whatsapp: null,
    });
  });

  it('el registro suma el RNT y la matrícula', () => {
    expect(registrationToRow({ ...details, whatsapp: '', rntNumber: '85421', registration: '1234' })).toEqual({
      nombre: 'Aventuras Antioquia',
      ciudad: 'Medellín',
      telefono: '3001234567',
      email: 'hola@aventuras.co',
      whatsapp: '',
      descripcion: 'Tours.',
      numero_rnt: '85421',
      matricula_camara_comercio: '1234',
    });
  });
});
