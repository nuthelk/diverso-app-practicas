import { $$ } from './dom.client';

/**
 * Grupo de botones (`[data-select="clave"]`) que enciende las capas (`[data-layer="clave"]`) de esa clave dentro de `root`.
 * `onSelect` recibe el botón elegido, para lo que cambie además de las capas.
 *
 * Las capas que no se ven al abrir la página vienen con `hidden`, así sus imágenes no compiten con la primera. Se
 * liberan cuando la página termina de cargar, o antes si alguien ya eligió otra.
 */
export function initSwitcher(root: HTMLElement, onSelect?: (button: HTMLButtonElement) => void): void {
  const buttons = $$<HTMLButtonElement>('[data-select]', root);
  const layers = $$('[data-layer]', root);
  const release = () => {
    layers.forEach((layer) => {
      layer.hidden = false;
    });
  };
  if (document.readyState === 'complete') release();
  else addEventListener('load', release, { once: true });

  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      release();
      buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      layers.forEach((layer) => layer.toggleAttribute('data-active', layer.dataset.layer === button.dataset.select));
      onSelect?.(button);
    }),
  );
}
