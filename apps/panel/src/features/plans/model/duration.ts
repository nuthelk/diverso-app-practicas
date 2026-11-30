/** Duración estructurada del formulario: cantidad + unidad ⇄ texto («2 días»). */

export const UNITS = ['days', 'hours', 'minutes'] as const;
export type DurationUnit = (typeof UNITS)[number];

const UNIT_LABELS: Record<DurationUnit, string> = {
  days: 'día',
  hours: 'hora',
  minutes: 'minuto',
};

/** «día» solo con cantidad 1; en cualquier otro caso, plural. */
function unitLabel(unit: DurationUnit, amount: number | null): string {
  return amount === 1 ? UNIT_LABELS[unit] : UNIT_LABELS[unit] + 's';
}

export function unitOptions(amount: number | null): { value: DurationUnit; label: string }[] {
  return UNITS.map((u) => ({ value: u, label: unitLabel(u, amount) }));
}

/** El texto que se guarda; vacío si la cantidad no es positiva. */
export function composeDuration(amount: number | null, unit: DurationUnit): string {
  const n = amount ?? 0;
  if (n <= 0) return '';
  return `${n} ${unitLabel(unit, n)}`;
}

/** Lo contrario de composeDuration; si el texto no trae cantidad y unidad, queda sin cantidad y en días. */
export function parseDuration(text: string): { amount: number | null; unit: DurationUnit } {
  const m = /(\d+(?:[.,]\d+)?)\s*(d[ií]a|hora|minuto|horas|d[ií]as|minutos)/i.exec(text);
  if (!m) return { amount: null, unit: 'days' };
  const u = m[2].toLowerCase();
  return {
    amount: parseFloat(m[1].replace(',', '.')),
    unit: u.startsWith('d') ? 'days' : u.startsWith('h') ? 'hours' : 'minutes',
  };
}
