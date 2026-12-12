import { $ } from '@/scripts/dom.client';
import { initSwitcher } from '@/scripts/switcher.client';

/** Al elegir un destino cambian juntas la foto, la ficha del teléfono (capas) y el texto, que es una región en vivo. */
export function initShowcase(): void {
  const root = $('#showcase');
  const where = $('#showcase-where');
  const summary = $('#showcase-summary');
  if (!root || !where || !summary) return;
  initSwitcher(root, ({ dataset }) => {
    where.textContent = dataset.where ?? '';
    summary.textContent = dataset.summary ?? '';
  });
}
