/**
 * Dónde dibujar una lista flotante (posición fija, relativa a la ventana) pegada a su botón: debajo si cabe, si no
 * arriba (del lado con más espacio), nunca más angosta que el botón y sin salirse por los costados.
 */

export interface TriggerRect {
  top: number;
  bottom: number;
  left: number;
  width: number;
}

export interface PopoverPlacement {
  side: 'below' | 'above';
  /** Debajo: distancia del borde superior de la ventana al de la lista. */
  top?: number;
  /** Arriba: distancia del borde inferior de la ventana al de la lista. */
  bottom?: number;
  left: number;
  minWidth: number;
  maxHeight: number;
}

/** Separación entre el botón y la lista. */
const GAP = 6;
/** Lo que la lista deja libre contra los bordes de la ventana. */
const MARGIN = 8;
/** El alto tope de la lista (`max-h-60`): más opciones se desplazan dentro. */
const MAX_HEIGHT = 240;

export function popoverPlacement(
  trigger: TriggerRect,
  content: { width: number; height: number },
  viewport: { width: number; height: number },
): PopoverPlacement {
  const spaceBelow = viewport.height - trigger.bottom - GAP - MARGIN;
  const spaceAbove = trigger.top - GAP - MARGIN;
  const wanted = Math.min(content.height, MAX_HEIGHT);
  const below = spaceBelow >= wanted || spaceBelow >= spaceAbove;
  const width = Math.max(content.width, trigger.width);
  const left = Math.max(MARGIN, Math.min(trigger.left, viewport.width - MARGIN - width));
  const maxHeight = Math.max(0, Math.min(MAX_HEIGHT, below ? spaceBelow : spaceAbove));
  return below
    ? { side: 'below', top: trigger.bottom + GAP, bottom: undefined, left, minWidth: trigger.width, maxHeight }
    : { side: 'above', top: undefined, bottom: viewport.height - trigger.top + GAP, left, minWidth: trigger.width, maxHeight };
}
