import { useRef, type KeyboardEvent } from 'react';
import Icon from './Icon';

export type SegmentOption = { value: string; label: string; icon?: string };

const ARROW_STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Elegir una opción entre pocas (Sistema / Claro / Oscuro): grupo de radios en una pista segmentada. Solo la elegida
 * entra con Tab; las flechas eligen la vecina y le pasan el foco.
 */
export default function SegmentedControl({
  options,
  value,
  onChange,
  label,
  labelledBy,
  size = 'default',
}: {
  options: SegmentOption[];
  value: string;
  onChange: (next: string) => void;
  /** Nombre del grupo; o `labelledBy` con el id de una etiqueta visible. */
  label?: string;
  labelledBy?: string;
  /** `sm` para un selector dentro de la cabecera de una tarjeta. */
  size?: 'default' | 'sm';
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKeyDown(e: KeyboardEvent, i: number) {
    const step = ARROW_STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    const nextIndex = (i + step + options.length) % options.length;
    onChange(options[nextIndex].value);
    buttons.current[nextIndex]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} aria-labelledby={labelledBy} className={`seg ${size === 'sm' ? 'seg-sm' : ''}`}>
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          ref={(el) => {
            buttons.current[i] = el;
          }}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => handleKeyDown(e, i)}
        >
          {o.icon && <Icon path={o.icon} className="size-4" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}
