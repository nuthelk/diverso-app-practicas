import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import { ICONS } from './icons';

/** Diálogos abiertos, el último arriba: solo el de arriba atiende Escape y Tab (una confirmación sobre un formulario). */
const openDialogs: HTMLElement[] = [];

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Diálogo modal: foco inicial dentro (un control con `data-autofocus`, si no el primero del contenido, si no «Cerrar»),
 * Tab que no sale, Escape y clic en el fondo que piden cerrar, y el foco de vuelta a quien lo abrió al cerrarse.
 * Se pinta en <body> (con un portal), fuera de cualquier contenedor con transformaciones.
 */
export default function Dialog(props: {
  open: boolean;
  title: string;
  description?: string;
  /** `alertdialog` para una pregunta que exige respuesta. */
  role?: 'dialog' | 'alertdialog';
  onClose: () => void;
  children?: ReactNode;
  /** Botones de acción, alineados a la derecha bajo el contenido. */
  footer?: ReactNode;
  /** `wide` para listas con columnas (Fechas y cupos); por defecto, el ancho de un formulario o una pregunta. */
  size?: 'default' | 'wide';
}) {
  if (!props.open) return null;
  return createPortal(<OpenDialog {...props} />, document.body);
}

function OpenDialog({
  title,
  description,
  role = 'dialog',
  onClose,
  children,
  footer,
  size = 'default',
}: Parameters<typeof Dialog>[0]) {
  const uid = useId();
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // El oyente de teclado se registra una vez: lee siempre el `onClose` más reciente.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Corre al montar (antes de pintar: el foco ya está adentro en el primer cuadro) y deshace todo al desmontar.
  useLayoutEffect(() => {
    const backdrop = backdropRef.current!;
    const panel = panelRef.current!;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    openDialogs.push(backdrop);

    const initial =
      backdrop.querySelector<HTMLElement>('[data-autofocus]') ??
      [...backdrop.querySelectorAll('[data-content], [data-footer]')].map((z) => z.querySelector<HTMLElement>(FOCUSABLE)).find(Boolean) ??
      backdrop.querySelector<HTMLElement>('[data-close]');
    (initial ?? panel).focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (openDialogs.at(-1) !== backdrop) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const controls = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = controls[0] ?? panel;
      const last = controls.at(-1) ?? panel;
      const active = document.activeElement;
      if (!panel.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      openDialogs.splice(openDialogs.indexOf(backdrop), 1);
      document.documentElement.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return (
    // Escape (en el documento) y el botón «Cerrar» son el camino de teclado; el clic en el fondo es un atajo para el puntero.
    <div
      data-dialog-backdrop=""
      ref={backdropRef}
      className="scrim fixed inset-0 z-[80] grid place-items-end sm:place-items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        aria-describedby={description ? `${uid}-description` : undefined}
        tabIndex={-1}
        className={`pop flex w-full flex-col overflow-hidden rounded-t-sheet ${
          size === 'wide' ? 'max-h-[min(92vh,840px)] max-w-3xl' : 'max-h-[min(88vh,720px)] max-w-lg'
        }
        text-ink outline-none [--focus-ring:var(--focus)] sm:rounded-sheet`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            <h2 id={`${uid}-title`} className="text-section">
              {title}
            </h2>{' '}
            {description && (
              <p id={`${uid}-description`} className="mt-0.5 text-detail text-ink-3">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            className="icon-button -mt-1 -mr-2 border-transparent bg-transparent"
            data-close=""
            aria-label="Cerrar"
            onClick={onClose}
          >
            <Icon path={ICONS.close} className="size-5" />
          </button>
        </div>{' '}
        {children != null && children !== false && (
          <div data-content="" className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {children}
          </div>
        )}{' '}
        {footer != null && footer !== false && (
          <div data-footer="" className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
