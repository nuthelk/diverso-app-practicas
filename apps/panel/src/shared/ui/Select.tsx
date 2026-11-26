import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import Icon from './Icon';
import { ICONS } from './icons';

/** Dropdown propio (el <select> nativo no se puede estilizar en oscuro). */
export type SelectOption = { value: string; label: string };

/**
 * Botón + lista de opciones. Se nombra con `label` (texto) o `labelledBy` (id de una etiqueta visible) y el
 * nombre del botón suma el valor elegido. Teclado: ↓/↑ abren; dentro, ↓/↑/Inicio/Fin mueven, Enter o espacio eligen,
 * Escape cierra y devuelve el foco al botón.
 */
export default function Select({
  options,
  value,
  onChange,
  className = '',
  label,
  labelledBy,
}: {
  options: SelectOption[];
  value: string;
  onChange: (next: string) => void;
  className?: string;
  label?: string;
  labelledBy?: string;
}) {
  const uid = useId();
  const buttonId = `${uid}-button`;
  const labelId = `${uid}-label`;
  const nameIds = labelledBy ?? (label ? labelId : undefined);

  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  const currentLabel = options.find((o) => o.value === value)?.label ?? value;

  // Al abrir, el foco va a la opción elegida (el efecto corre cuando la lista ya está dibujada).
  useEffect(() => {
    if (!open) return;
    const selectedIndex = options.findIndex((o) => o.value === value);
    items.current[Math.max(selectedIndex, 0)]?.focus();
    // Solo al abrir (depende de `open` y nada más): elegir con el teclado no debe volver a mover el foco.
  }, [open]);

  function openList() {
    setOpen(true);
  }

  function closeList(restoreFocus = true) {
    setOpen(false);
    if (restoreFocus) button.current?.focus();
  }

  function choose(v: string) {
    onChange(v);
    closeList();
  }

  function handleButtonKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) openList();
    }
  }

  function handleListKeyDown(e: KeyboardEvent) {
    const list = items.current.filter((li): li is HTMLLIElement => li !== null);
    const i = list.indexOf((e.target as HTMLElement).closest('li') as HTMLLIElement);
    const focusAt = (n: number) => {
      e.preventDefault();
      list[Math.min(Math.max(n, 0), list.length - 1)]?.focus();
    };
    if (e.key === 'ArrowDown') focusAt(i + 1);
    else if (e.key === 'ArrowUp') focusAt(i - 1);
    else if (e.key === 'Home') focusAt(0);
    else if (e.key === 'End') focusAt(list.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (i >= 0) choose(options[i].value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation(); // dentro de un diálogo, Escape cierra la lista y no el diálogo
      closeList();
    }
  }

  function handleBlur(e: FocusEvent) {
    if (!root.current?.contains(e.relatedTarget as Node)) setOpen(false);
  }

  return (
    <div className={`relative min-w-0 ${className}`} ref={root} onBlur={handleBlur}>
      {label && (
        <span id={labelId} className="sr-only">
          {label}
        </span>
      )}{' '}
      <button
        type="button"
        id={buttonId}
        ref={button}
        className="campo flex w-full items-center justify-between gap-2 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={nameIds ? `${nameIds} ${buttonId}` : undefined}
        onClick={() => (open ? closeList(false) : openList())}
        onKeyDown={handleButtonKeyDown}
      >
        <span className="truncate">{currentLabel}</span>
        <Icon path={ICONS.chevron} className={`size-4 text-tinta-2 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>{' '}
      {open && (
        // Las opciones reciben el foco (↓/↑) y el teclado se atiende en la lista.
        <ul
          className="aparecer absolute z-30 mt-1.5 max-h-60 w-full overflow-y-auto rounded-hoja-chica border
        border-linea bg-superficie py-1 shadow-xl shadow-black/20"
          role="listbox"
          aria-labelledby={nameIds}
          onKeyDown={handleListKeyDown}
        >
          {options.map((o, i) => (
            <li
              key={o.value}
              role="option"
              tabIndex={-1}
              aria-selected={o.value === value}
              ref={(el) => {
                items.current[i] = el;
              }}
              className={`flex w-full cursor-pointer items-center gap-2 px-3.5 py-2.5 text-left text-cuerpo transition-colors
            ${o.value === value ? 'bg-niebla-2 font-bold text-helecho' : 'text-tinta hover:bg-niebla-2'}`}
              onClick={() => choose(o.value)}
            >
              {o.value === value ? <Icon path={ICONS.check} className="size-3.5" /> : <span className="size-3.5 shrink-0"></span>}
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
