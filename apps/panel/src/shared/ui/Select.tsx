import { useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import { ICONS } from './icons';
import { focusInList, useAnchoredPopover } from './useAnchoredPopover';

/** Dropdown propio (el <select> nativo no se puede estilizar en oscuro). */
export type SelectOption = { value: string; label: string };

/**
 * Botón + lista de opciones. Se nombra con `label` (texto) o `labelledBy` (id de una etiqueta visible) y el
 * nombre del botón suma el valor elegido. Teclado: ↓/↑ abren; dentro, ↓/↑/Inicio/Fin mueven, Enter o espacio eligen,
 * Escape cierra y devuelve el foco al botón.
 *
 * La lista flota en <body> junto al botón (`useAnchoredPopover`): debajo si cabe y si no arriba, nunca más angosta
 * que el botón, y se cierra al desplazar, al cambiar el tamaño de la ventana o con un clic fuera.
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
  const listId = `${uid}-list`;
  const nameIds = labelledBy ?? (label ? labelId : undefined);

  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  const currentLabel = options.find((o) => o.value === value)?.label ?? value;

  function closeList(restoreFocus = true) {
    setOpen(false);
    if (restoreFocus) button.current?.focus({ preventScroll: true });
  }

  // Al abrir, el foco va a la opción elegida (o a la primera).
  const isInside = useAnchoredPopover({
    open,
    root,
    anchor: button,
    popover: list,
    onOpen: (listElement) => {
      const selectedIndex = options.findIndex((o) => o.value === value);
      focusInList(listElement, items.current[Math.max(selectedIndex, 0)]);
    },
    onDismiss: closeList,
  });

  function choose(v: string) {
    onChange(v);
    closeList();
  }

  function handleButtonKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) setOpen(true);
    }
  }

  function handleListKeyDown(e: KeyboardEvent) {
    const enabled = items.current.filter((li): li is HTMLLIElement => li !== null);
    const i = enabled.indexOf((e.target as HTMLElement).closest('li') as HTMLLIElement);
    const focusAt = (n: number) => {
      e.preventDefault();
      focusInList(list.current, enabled[Math.min(Math.max(n, 0), enabled.length - 1)]);
    };
    if (e.key === 'ArrowDown') focusAt(i + 1);
    else if (e.key === 'ArrowUp') focusAt(i - 1);
    else if (e.key === 'Home') focusAt(0);
    else if (e.key === 'End') focusAt(enabled.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (i >= 0) choose(options[i].value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation(); // dentro de un diálogo, Escape cierra la lista y no el diálogo
      closeList();
    }
  }

  // El foco que pasa del botón a la lista (o al revés) sigue adentro: la lista vive en el portal, fuera de `root`.
  function handleBlur(e: FocusEvent) {
    if (!isInside(e.relatedTarget)) setOpen(false);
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
        className="field flex w-full items-center justify-between gap-2 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={nameIds ? `${nameIds} ${buttonId}` : undefined}
        onClick={() => (open ? closeList(false) : setOpen(true))}
        onKeyDown={handleButtonKeyDown}
      >
        <span className="truncate">{currentLabel}</span>
        <Icon path={ICONS.chevron} className={`size-4 text-ink-2 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>{' '}
      {open &&
        createPortal(
          // Las opciones reciben el foco (↓/↑) y el teclado se atiende en la lista. Va sobre los diálogos (z-80).
          <ul
            ref={list}
            id={listId}
            className="appear fixed z-[85] max-h-60 max-w-[calc(100vw-16px)] overflow-y-auto rounded-card border
          border-line bg-surface py-1 shadow-xl shadow-black/20"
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
                className={`flex w-full cursor-pointer items-center gap-2 px-3.5 py-2.5 text-left text-body transition-colors
              ${o.value === value ? 'bg-sunken font-bold text-primary' : 'text-ink hover:bg-sunken'}`}
                onClick={() => choose(o.value)}
              >
                {o.value === value ? <Icon path={ICONS.check} className="size-3.5" /> : <span className="size-3.5 shrink-0"></span>}
                {o.label}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}
