import { useId, useRef, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent, type Ref } from 'react';
import { createPortal } from 'react-dom';
import ErrorAlert from './ErrorAlert';
import Icon from './Icon';
import { ICONS } from './icons';
import { HOURS, formatTypedTime, minuteOptions, parseTimeText, splitTime, typedTime, withHour, withMinute } from './time-of-day';
import { centerInList, focusInList, useAnchoredPopover } from './useAnchoredPopover';

const INVALID_TIME_MESSAGE = 'Escribe una hora válida (HH:MM).';

/** La opción elegida de una columna, o la primera si no hay. */
const chosenOrFirst = (list: HTMLElement | null) =>
  list?.querySelector<HTMLElement>('[aria-selected="true"]') ?? list?.querySelector<HTMLElement>('[role="option"]');

export type TimeFieldProps = {
  /** «HH:MM» (24 h) o '' sin hora. */
  value: string;
  /** Una hora completa y válida, o '' (vacío o mal escrito: lo guardado no queda distinto de lo que se ve). */
  onChange: (next: string) => void;
  /**
   * Terminó de editar: eligió los minutos en la lista (`next` es el propio campo, que recupera el foco) o salió del
   * control con una hora válida o vacía (`next` es a dónde va el foco; `null` si cerró la lista con un clic fuera).
   * Una hora mal escrita no lo dispara.
   */
  onCommit?: (next: EventTarget | null) => void;
  id?: string;
  /** Clases del contenedor (ancho, `shrink-0`…). */
  className?: string;
  disabled?: boolean;
  required?: boolean;
  /** Marca el campo inválido (el error lo muestra quien lo usa). */
  invalid?: boolean;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false';
} & { [data: `data-${string}`]: string | undefined };

/**
 * Campo de hora propio (el selector nativo de `<input type="time">` no sigue el diseño del panel ni el modo oscuro).
 *
 * Se escribe rápido: las cifras se vuelven HH:MM (730 → 07:30, 1945 → 19:45), acepta «7:30» y solo la hora («19») es
 * en punto. Lo mal escrito avisa al salir del campo («Escribe una hora válida (HH:MM).») y no se emite.
 *
 * El reloj (o ↓ / Alt+↓ en el campo) abre una lista flotante con dos columnas, «Hora» (00–23) y «Min» (de 5 en 5, más
 * el minuto actual si no es múltiplo de 5), con el mismo aspecto que la de `Select` y ubicada igual
 * (`useAnchoredPopover`). Elegir la hora la deja abierta y pasa a los minutos; elegir los minutos la cierra, devuelve
 * el foco al campo y avisa `onCommit`. Teclado en la lista: ↑/↓ e Inicio/Fin en la columna, ←/→ cambian de columna,
 * Enter o espacio eligen, Escape cierra y Tab sale por el campo.
 */
export default function TimeField({
  value,
  onChange,
  onCommit,
  id,
  className = '',
  disabled = false,
  required,
  invalid = false,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  ...data
}: TimeFieldProps) {
  const uid = useId();
  const popoverId = `${uid}-popover`;
  const errorId = `${uid}-error`;

  const [open, setOpen] = useState(false);
  /** Lo que muestra el campo (lo que se está escribiendo). */
  const [draft, setDraft] = useState(value);
  /** El último valor que el campo emitió o recibió: si `value` cambia desde afuera, el campo lo muestra. */
  const [syncedValue, setSyncedValue] = useState(value);
  /** Lo escrito no es una hora (se avisa al terminar). */
  const [badText, setBadText] = useState(false);
  if (value !== syncedValue) {
    setSyncedValue(value);
    setDraft(value);
    setBadText(false);
  }

  const root = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const hourList = useRef<HTMLUListElement>(null);
  const minuteList = useRef<HTMLUListElement>(null);

  /** La hora que se ve en el campo: la que la lista muestra elegida y sobre la que se elige. */
  const current = parseTimeText(draft) ?? '';
  const shown = splitTime(current);

  /** Muestra y emite una hora (o vacío): lo que se ve y lo guardado quedan iguales. */
  function emit(next: string) {
    setDraft(next);
    setSyncedValue(next);
    setBadText(false);
    if (next !== value) onChange(next);
  }

  /** Termina lo escrito: lo completa y lo emite, o avisa y deja el valor vacío. true si quedó una hora (o nada). */
  function commitText(): boolean {
    const time = draft.trim() === '' ? '' : parseTimeText(draft);
    if (time !== null) {
      emit(time);
      return true;
    }
    setBadText(true);
    setSyncedValue('');
    if (value !== '') onChange('');
    return false;
  }

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) input.current?.focus({ preventScroll: true });
  }

  // Al abrir: las dos elegidas quedan centradas en su columna y el foco va a la hora.
  const isInside = useAnchoredPopover({
    open,
    root,
    anchor,
    popover,
    onOpen: () => {
      const hourItem = chosenOrFirst(hourList.current);
      centerInList(hourList.current, hourItem);
      centerInList(minuteList.current, chosenOrFirst(minuteList.current));
      hourItem?.focus({ preventScroll: true });
    },
    onDismiss: (restoreFocus) => {
      close(restoreFocus);
      // Un clic fuera también es terminar de editar (el foco no vuelve al control, así que no habrá `blur`).
      if (!restoreFocus && commitText()) onCommit?.(null);
    },
  });

  function handleInput(e: ChangeEvent<HTMLInputElement>) {
    const text = formatTypedTime(e.target.value);
    setDraft(text);
    const time = text === '' ? '' : typedTime(text);
    if (time === null) return; // a medias o ambiguo: se lee al terminar
    setBadText(false);
    setSyncedValue(time);
    if (time !== value) onChange(time);
  }

  function handleInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault(); // también Alt+↓, como los selectores nativos
      setOpen(true);
    } else if (e.key === 'Enter' && commitText()) {
      onCommit?.(e.currentTarget); // sin preventDefault: Enter sigue enviando el formulario
    }
  }

  // Salir del control (no del campo al reloj o a la lista, que viven en el portal) termina lo escrito.
  function handleBlur(e: FocusEvent) {
    if (isInside(e.relatedTarget)) return;
    setOpen(false);
    if (commitText()) onCommit?.(e.relatedTarget);
  }

  function chooseHour(hour: string) {
    emit(withHour(current, hour));
    focusInList(minuteList.current, chosenOrFirst(minuteList.current));
  }

  function chooseMinute(minute: string) {
    emit(withMinute(current, minute));
    close(true);
    onCommit?.(input.current);
  }

  function handlePopoverKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation(); // dentro de un diálogo, Escape cierra la lista y no el diálogo
      close(true);
      return;
    }
    if (e.key === 'Tab') {
      close(true); // sin preventDefault: el navegador sigue el Tab desde el campo
      return;
    }
    const item = (e.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    const list = item?.closest<HTMLElement>('[role="listbox"]');
    if (!item || !list) return;
    const items = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
    const i = items.indexOf(item);
    const focusAt = (n: number) => {
      e.preventDefault();
      focusInList(list, items[Math.min(Math.max(n, 0), items.length - 1)]);
    };
    if (e.key === 'ArrowDown') focusAt(i + 1);
    else if (e.key === 'ArrowUp') focusAt(i - 1);
    else if (e.key === 'Home') focusAt(0);
    else if (e.key === 'End') focusAt(items.length - 1);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const target = e.key === 'ArrowRight' ? minuteList.current : hourList.current;
      if (target !== list) focusInList(target, chosenOrFirst(target));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const chosen = item.dataset.value ?? '';
      if (list === hourList.current) chooseHour(chosen);
      else chooseMinute(chosen);
    }
  }

  const describedByIds = [describedBy, badText ? errorId : undefined].filter(Boolean).join(' ') || undefined;
  const isInvalid = badText || invalid || ariaInvalid === true || ariaInvalid === 'true';

  return (
    <div ref={root} className={`min-w-0 ${className}`} onBlur={handleBlur}>
      <div ref={anchor} className="relative">
        <input
          {...data}
          ref={input}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          maxLength={5}
          placeholder="HH:MM"
          role="combobox"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          aria-label={ariaLabel}
          aria-describedby={describedByIds}
          aria-invalid={isInvalid ? 'true' : undefined}
          required={required}
          disabled={disabled}
          value={draft}
          onChange={handleInput}
          onKeyDown={handleInputKeyDown}
          onFocus={() => setOpen(false)} // volver al campo (clic o foco) cierra la lista para seguir escribiendo
          className="field figure pr-11"
        />
        {/* Fuera del orden de Tab, como el del selector nativo: desde el campo se abre con ↓ (lo anuncia el combobox). */}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Elegir hora"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          disabled={disabled}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-field text-ink-2 transition-colors
            hover:text-ink disabled:cursor-not-allowed disabled:opacity-55"
          onClick={() => (open ? close(true) : setOpen(true))}
        >
          <Icon path={ICONS.clock} />
        </button>
      </div>
      {badText && (
        <ErrorAlert id={errorId} className="mt-1 text-detail">
          {INVALID_TIME_MESSAGE}
        </ErrorAlert>
      )}
      {open &&
        createPortal(
          // El mismo aspecto que la lista de `Select`; va sobre los diálogos (z-80).
          <div
            ref={popover}
            id={popoverId}
            role="dialog"
            aria-label="Elegir hora"
            className="appear fixed z-[85] flex max-h-60 max-w-[calc(100vw-16px)] overflow-hidden rounded-card border
              border-line bg-surface shadow-xl shadow-black/20"
            onKeyDown={handlePopoverKeyDown}
          >
            <TimeColumn heading="Hora" label="Hora" listRef={hourList} options={HOURS} selected={shown?.hour} onChoose={chooseHour} />
            <TimeColumn
              heading="Min"
              label="Minutos"
              listRef={minuteList}
              options={minuteOptions(shown?.minute ?? null)}
              selected={shown?.minute}
              onChoose={chooseMinute}
              className="border-l border-line"
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Una columna del selector: su título visible y la lista de opciones (las cifras, tabulares). */
function TimeColumn({
  heading,
  label,
  listRef,
  options,
  selected,
  onChoose,
  className = '',
}: {
  heading: string;
  /** Nombre accesible de la lista. */
  label: string;
  listRef: Ref<HTMLUListElement>;
  options: readonly string[];
  selected: string | undefined;
  onChoose: (option: string) => void;
  className?: string;
}) {
  return (
    <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${className}`}>
      <span aria-hidden="true" className="section-label px-3.5 pt-2.5 pb-1">
        {heading}
      </span>
      <ul ref={listRef} role="listbox" aria-label={label} className="relative min-h-0 flex-1 overflow-y-auto py-1">
        {options.map((option) => (
          <li
            key={option}
            role="option"
            tabIndex={-1}
            data-value={option}
            aria-selected={option === selected}
            className={`flex w-full cursor-pointer items-center gap-2 px-3.5 py-2.5 text-left text-body lining-nums tabular-nums
              transition-colors ${option === selected ? 'bg-sunken font-bold text-primary' : 'text-ink hover:bg-sunken'}`}
            onClick={() => onChoose(option)}
          >
            {option === selected ? <Icon path={ICONS.check} className="size-3.5" /> : <span className="size-3.5 shrink-0"></span>}
            {option}
          </li>
        ))}
      </ul>
    </div>
  );
}
