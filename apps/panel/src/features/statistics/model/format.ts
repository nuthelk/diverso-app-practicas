/**
 * Cifras abreviadas de Estadísticas («$46,1 M», «$450 mil», «63 %»). El espacio antes de la unidad es duro (no se
 * parte la cifra al final de una línea). Para el lector de pantalla, `spokenCop` las dice en palabras.
 */

/** Espacio duro. */
export const NBSP = '\u{a0}';

const oneDecimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/** La cifra y su escala: millones (con un decimal), miles (enteros) o pesos. Lo que redondea a 1.000 mil pasa a millones. */
function scaled(v: number): { number: string; unit: 'M' | 'mil' | '' } {
  const abs = Math.abs(v);
  if (Math.round(abs / 1000) >= 1000) return { number: oneDecimal.format(v / 1_000_000), unit: 'M' };
  if (Math.round(abs) >= 1000) return { number: whole.format(v / 1000), unit: 'mil' };
  return { number: whole.format(v), unit: '' };
}

/** «$46,1 M», «$12 M», «$450 mil» o «$900». */
export function compactCop(v: number): string {
  const { number, unit } = scaled(v);
  return unit ? `$${number}${NBSP}${unit}` : `$${number}`;
}

/** «46,1 millones de pesos», «1 millón de pesos», «450 mil pesos» o «900 pesos». */
export function spokenCop(v: number): string {
  const { number, unit } = scaled(v);
  if (unit === 'M') return `${number} ${number === '1' ? 'millón' : 'millones'} de pesos`;
  if (unit === 'mil') return `${number} mil pesos`;
  return `${number} pesos`;
}

/** Una tasa (0 a 1) como porcentaje entero: «63 %». */
export function percentText(rate: number): string {
  return `${Math.round(rate * 100)}${NBSP}%`;
}
