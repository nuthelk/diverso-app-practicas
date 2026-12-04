import { useCallback, useEffectEvent, useLayoutEffect, type RefObject } from 'react';
import { popoverPlacement } from './popover-placement';

/**
 * Lo que comparten las listas flotantes del panel (`Select`, `TimeField`): se dibujan en <body> (con un portal) y con
 * posición fija calculada desde su control, así ninguna tarjeta con `overflow-hidden` las recorta. Van debajo si caben
 * y si no arriba, nunca más angostas que el control. Como quedan fijas, se cierran si la página o un contenedor se
 * desplaza, si cambia el tamaño de la ventana o con un clic fuera.
 *
 * Devuelve `isInside(node)`: si el nodo es parte del control (`root`) o de la lista flotante (`popover`). El control lo
 * usa en su `onBlur`, porque el foco que pasa del control a la lista (o al revés) sigue adentro aunque la lista viva en
 * el portal.
 */
export function useAnchoredPopover({
  open,
  root,
  anchor,
  popover,
  onOpen,
  onDismiss,
}: {
  open: boolean;
  /** El control completo: un clic aquí no cuenta como «fuera». */
  root: RefObject<HTMLElement | null>;
  /** Junto a qué se dibuja la lista (y su ancho mínimo). */
  anchor: RefObject<HTMLElement | null>;
  /** La lista flotante, ya en el portal. */
  popover: RefObject<HTMLElement | null>;
  /** Ya ubicada y antes de pintar: llevar el foco (y el desplazamiento) a la opción elegida. */
  onOpen: (popover: HTMLElement) => void;
  /**
   * Se cierra sola: desplazar o cambiar el tamaño (`restoreFocus`, el foco vuelve al control) o un clic fuera (el clic
   * se queda con el foco).
   */
  onDismiss: (restoreFocus: boolean) => void;
}): (node: unknown) => boolean {
  const isInside = useCallback(
    (node: unknown) => node instanceof Node && (!!root.current?.contains(node) || !!popover.current?.contains(node)),
    [root, popover],
  );
  const opened = useEffectEvent(onOpen);
  const dismissed = useEffectEvent(onDismiss);

  // Al abrir (antes de pintar): ubica la lista junto al control y lleva el foco adentro. Mientras está abierta,
  // desplazar, cambiar el tamaño de la ventana o un clic fuera la cierran (fija, quedaría despegada).
  useLayoutEffect(() => {
    if (!open) return;
    const element = popover.current;
    const trigger = anchor.current;
    if (!element || !trigger) return;

    const rect = trigger.getBoundingClientRect();
    element.style.minWidth = `${rect.width}px`;
    const p = popoverPlacement(
      rect,
      { width: element.offsetWidth, height: element.scrollHeight },
      { width: window.innerWidth, height: window.innerHeight },
    );
    element.style.top = p.top === undefined ? '' : `${p.top}px`;
    element.style.bottom = p.bottom === undefined ? '' : `${p.bottom}px`;
    element.style.left = `${p.left}px`;
    element.style.maxHeight = `${p.maxHeight}px`;
    opened(element);

    const onScroll = (e: Event) => {
      if (e.target instanceof Node && element.contains(e.target)) return; // desplazarse entre las opciones
      dismissed(true);
    };
    const onResize = () => dismissed(true);
    const onPointerDown = (e: PointerEvent) => {
      if (!isInside(e.target)) dismissed(false); // el clic se queda con el foco
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
    // Solo al abrir y cerrar: elegir con el teclado no debe volver a mover el foco ni la lista. Los refs no cambian.
  }, [open, anchor, popover, isInside]);

  return isInside;
}

/** Deja la opción a la vista dentro de su lista (lo justo), sin desplazar la página (la lista es fija). */
export function focusInList(list: HTMLElement | null, item: HTMLElement | null | undefined) {
  if (!item) return;
  item.focus({ preventScroll: true });
  if (!list) return;
  if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
  else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }
}

/** Centra la opción en su lista (al abrir, para ver también las vecinas). La lista debe ser `relative`. */
export function centerInList(list: HTMLElement | null, item: HTMLElement | null | undefined) {
  if (!list || !item) return;
  list.scrollTop = Math.max(0, item.offsetTop - (list.clientHeight - item.offsetHeight) / 2);
}
