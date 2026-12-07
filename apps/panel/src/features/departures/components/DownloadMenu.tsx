import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { csvFileName, travelersCsv } from '../model/csv';
import type { DepartureSheet } from '../model/departure';
import { DEPARTURE_ICONS } from './icons';

/**
 * Baja la lista como archivo CSV: un enlace temporal a un Blob, dentro del documento (Firefox lo exige para descargar) solo
 * mientras se hace clic. La URL se suelta después, no en el mismo instante: el navegador aún tiene que leer el Blob.
 */
function downloadCsv({ plan, date, bookings }: DepartureSheet) {
  const url = URL.createObjectURL(new Blob([travelersCsv(bookings, date.fecha)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = csvFileName(plan.titulo, date.fecha);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function Item({ icon, title, hint, onClick }: { icon: string; title: string; hint: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={onClick}
      className="flex min-h-[52px] w-full items-center gap-3 rounded-field px-3 py-1.5 text-left hover:bg-fog-2"
    >
      <Icon path={icon} className="size-5" />
      <span>
        <b className="block leading-snug">{title}</b>
        <small className="block text-detail leading-snug text-ink-2">{hint}</small>
      </span>
    </button>
  );
}

/**
 * «Descargar»: PDF (la misma impresión del navegador, donde se elige «Guardar como PDF») y CSV. Un menú por teclado:
 * al abrirlo el foco va al primer elemento, las flechas lo recorren, Escape lo cierra y devuelve el foco al botón.
 */
export default function DownloadMenu({ sheet }: { sheet: DepartureSheet }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const buttonId = useId();
  const menuId = useId();

  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];

  useEffect(() => {
    if (open) items()[0]?.focus();
  }, [open]);

  // Un clic fuera lo cierra (el clic se queda con el foco).
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) button.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const target = { ArrowDown: (at + 1) % list.length, ArrowUp: (at - 1 + list.length) % list.length, Home: 0, End: list.length - 1 }[event.key];
    if (target !== undefined) {
      event.preventDefault();
      list[target]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      close(false);
    }
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        id={buttonId}
        type="button"
        className="btn btn-secondary"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
      >
        <Icon path={DEPARTURE_ICONS.download} />
        Descargar
        <Icon path={ICONS.chevron} className={`size-4 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          className="absolute top-full right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2.5rem)] rounded-leaf-sm border border-line bg-surface p-1.5 shadow-lg"
          onKeyDown={onKeyDown}
        >
          <div id={menuId} ref={menu} role="menu" aria-labelledby={buttonId}>
            <Item
              icon={ICONS.document}
              title="PDF"
              hint={'Elige "Guardar como PDF" en la ventana de impresión'}
              onClick={() => {
                close(false);
                window.print();
              }}
            />
            <Item
              icon={DEPARTURE_ICONS.table}
              title="CSV"
              hint="Para Excel o la aseguradora"
              onClick={() => {
                close(false);
                downloadCsv(sheet);
              }}
            />
          </div>
          <p className="mx-1.5 mt-1 mb-1 border-t border-line pt-2 text-detail text-ink-2">
            Solo reservas pagadas. Lleva datos personales: úsala para operar el viaje y el seguro.
          </p>
        </div>
      )}
    </div>
  );
}
