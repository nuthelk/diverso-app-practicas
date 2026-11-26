/** Formateo idéntico al de la app del viajero (es-CO). */

const copFmt = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

/** «uno» si n es 1; si no, «otros». */
export function plural(n: number, one: string, other: string): string {
  return n === 1 ? one : other;
}

/** «A», «A y B» o «A, B y C». */
export function joinNames(names: string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : (names[0] ?? '');
}

export function cop(v: number): string {
  return copFmt.format(v);
}

const shortFmt = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

export function shortDate(iso: string): string {
  return shortFmt.format(new Date(iso + 'T12:00:00')).replace('.', '');
}

const longFmt = new Intl.DateTimeFormat('es-CO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function longDate(iso: string): string {
  const s = longFmt.format(new Date(iso + 'T12:00:00'));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function todayISO(): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

const proseFmt = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });

/** Fecha para usar dentro de una frase: «24 de octubre de 2026». */
export function proseDate(iso: string): string {
  return proseFmt.format(new Date(iso.slice(0, 10) + 'T12:00:00'));
}

const decimalFmt = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Un decimal con coma: «4,3». */
export function decimal1(v: number): string {
  return decimalFmt.format(v);
}
