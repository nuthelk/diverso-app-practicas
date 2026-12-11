/** Utilidades de DOM compartidas por los scripts del navegador. */

export const $ = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = document): T | null =>
  scope.querySelector<T>(selector);

export const $$ = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = document): T[] => [
  ...scope.querySelectorAll<T>(selector),
];

/** La persona pidió menos movimiento: todo se ve estático y completo. */
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** Mouse o trackpad (no táctil): habilita lo que depende de pasar el cursor. */
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
