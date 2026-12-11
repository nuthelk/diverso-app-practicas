import { $$, finePointer, reduceMotion } from '@/scripts/dom.client';

/** Tarjetas `[data-tilt]`: inclinación 3D siguiendo el cursor (solo puntero fino y sin movimiento reducido). */
export function initTilt(): void {
  if (!finePointer.matches || reduceMotion.matches) return;
  $$('[data-tilt]').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const { clientX, clientY } = event as PointerEvent;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--ry', (((clientX - box.left) / box.width - 0.5) * 9).toFixed(2) + 'deg');
      card.style.setProperty('--rx', (-((clientY - box.top) / box.height - 0.5) * 9).toFixed(2) + 'deg');
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
}
