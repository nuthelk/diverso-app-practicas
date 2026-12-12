import { $ } from '@/scripts/dom.client';
import { initSwitcher } from '@/scripts/switcher.client';

/** Cada paso cambia la pantalla del teléfono. En una columna el teléfono puede haber quedado arriba: vuelve a la vista. */
export function initTour(): void {
  const root = $('#app-tour');
  if (!root) return;
  const phone = $('.tour-phone', root);
  const oneColumn = matchMedia('(max-width: 899px)');
  initSwitcher(root, () => {
    if (oneColumn.matches) phone?.scrollIntoView({ block: 'nearest' });
  });
}
