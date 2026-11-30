/**
 * La traducción entre la fila de `agencies` y los datos que edita la persona (`AgencyDetails` y el registro): leer la
 * agencia para el formulario y escribir los datos como columnas.
 */

import type { Agency } from '../model/agency';
import type { AgencyDetails, RegistrationDetails, SavableAgencyDetails } from '../model/agency-details';

/** Los datos editables de una agencia como texto de formulario (los contactos que la base deja en null, vacíos). */
export function detailsFromAgency(a: Pick<Agency, 'nombre' | 'ciudad' | 'telefono' | 'email' | 'whatsapp' | 'descripcion'>): AgencyDetails {
  return {
    name: a.nombre,
    city: a.ciudad,
    phone: a.telefono ?? '',
    email: a.email ?? '',
    whatsapp: a.whatsapp ?? '',
    description: a.descripcion,
  };
}

/** Las seis columnas de contacto que edita la dueña (ni RNT, ni matrícula, ni estado). */
export function detailsToRow(d: SavableAgencyDetails) {
  return {
    nombre: d.name,
    descripcion: d.description,
    ciudad: d.city,
    telefono: d.phone,
    email: d.email,
    whatsapp: d.whatsapp,
  };
}

/** La fila nueva del registro: los datos de contacto más el RNT y la matrícula. */
export function registrationToRow(d: RegistrationDetails) {
  return {
    nombre: d.name,
    ciudad: d.city,
    telefono: d.phone,
    email: d.email,
    whatsapp: d.whatsapp,
    descripcion: d.description,
    numero_rnt: d.rntNumber,
    matricula_camara_comercio: d.registration,
  };
}
