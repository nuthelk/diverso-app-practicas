import { $, $$, finePointer } from '@/scripts/dom.client';

/**
 * Pilares `.flip`: solo el botón alterna la cara (Enter o Espacio) y `aria-pressed` refleja el estado real; en táctil
 * basta tocar la tarjeta. Con el mouse el CSS muestra la cara de atrás al pasar el cursor, sin tocar `aria-pressed`.
 * Enfocar con Tab no voltea nada.
 */
export function initFlip(): void {
  $$('.flip').forEach((card) => {
    const button = $<HTMLButtonElement>('.flip-btn', card);
    const stage = $('.flip-stage', card);
    if (!button || !stage) return;
    const setFlipped = (on: boolean) => {
      card.classList.toggle('is-flipped', on);
      button.setAttribute('aria-pressed', String(on));
    };
    button.addEventListener('click', () => setFlipped(!card.classList.contains('is-flipped')));
    stage.addEventListener('click', () => {
      if (!finePointer.matches) setFlipped(!card.classList.contains('is-flipped'));
    });
  });
}
