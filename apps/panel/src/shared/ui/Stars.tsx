import { decimal1 } from '@/shared/lib/format';
import { ICONS } from './icons';

/**
 * Calificación en estrellas (de 0 a `max`): se llenan las que corresponden al valor redondeado y el resto queda en gris.
 * Es una sola imagen con su texto («4,8 de 5 estrellas»), no cinco íconos sueltos.
 */
export default function Stars({ value, max = 5, className = '' }: { value: number; max?: number; className?: string }) {
  const filled = Math.min(Math.max(Math.round(value), 0), max);
  const shown = Number.isInteger(value) ? String(value) : decimal1(value);

  return (
    <span role="img" aria-label={`${shown} de ${max} estrellas`} className={`inline-flex gap-px align-middle text-star ${className}`}>
      {Array.from({ length: max }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className={`size-3.25 ${i < filled ? 'fill-current' : 'fill-line-strong'}`}
          aria-hidden="true"
          focusable="false"
        >
          <path d={ICONS.star} />
        </svg>
      ))}
    </span>
  );
}
