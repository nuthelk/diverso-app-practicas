import { useRef, type KeyboardEvent } from 'react';
import Icon from './Icon';

export type SegmentOption = { value: string; label: string; icon?: string };

const ARROW_STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Elegir una opción entre pocas (Sistema / Claro / Oscuro): grupo de radios. Solo la elegida entra con Tab; las flechas
 * eligen la vecina y le pasan el foco.
 */
export default function SegmentedControl({
  options,
  value,
  onChange,
  label,
  labelledBy,
}: {
  options: SegmentOption[];
  value: string;
  onChange: (next: string) => void;
  /** Nombre del grupo; o `labelledBy` con el id de una etiqueta visible. */
  label?: string;
  labelledBy?: string;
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
    <div
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      className="grid gap-0.5 rounded-pildora border border-contorno bg-niebla-2 p-[3px]"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-pildora px-1.5 text-detalle font-bold transition-colors
        ${selected ? 'bg-helecho text-sobre-helecho' : 'text-tinta-2 hover:text-tinta'}`}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => handleKeyDown(e, i)}
          >
            {o.icon && <Icon path={o.icon} className="size-4" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
