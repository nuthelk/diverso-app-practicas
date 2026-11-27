import { BOGOTA_OFFSET_MS, isValidPhone, LONG_MONTH_NAMES, maskPhone, normalizePhone } from '@/core';

/**
 * «Viajero desde noviembre de 2026» (`FinalPerfil`): el mes y el año del alta EN BOGOTÁ. El alta es
 * un instante (`created_at`, timestamptz): de 19:00 a 24:00 en Bogotá la fecha UTC ya es la del día
 * siguiente, y el teléfono puede estar en otra zona.
 */
export function travelerSinceText(createdAt: Date): string {
  const bogota = new Date(createdAt.getTime() - BOGOTA_OFFSET_MS);
  return `Viajero desde ${LONG_MONTH_NAMES[bogota.getUTCMonth()]} de ${bogota.getUTCFullYear()}`;
}

/**
 * El teléfono de «Información básica»: un celular colombiano con «+57» y agrupado como la máscara
 * del campo («+57 310 456 7890»); null si no hay. Un dato viejo que no es un celular va tal cual.
 */
export function phoneText(phone: string | null): string | null {
  const trimmed = phone?.trim() ?? '';
  if (trimmed === '') return null;
  const digits = normalizePhone(trimmed);
  return isValidPhone(digits) ? `+57 ${maskPhone(digits)}` : trimmed;
}
