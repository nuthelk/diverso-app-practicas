import { $, $$ } from '@/scripts/dom.client';
import { filterStatus, matchesFilter } from './gallery';

/** Filtra la galería: lo que no es de la categoría se atenúa y sale del árbol de accesibilidad; el total se anuncia. */
export function initFilter(): void {
  const status = $('#places-status');
  const places = $$('#places [data-category]');
  const buttons = $$<HTMLButtonElement>('#destinos [data-filter]');
  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      const filter = button.dataset.filter ?? '';
      const matching = places.filter((place) => matchesFilter(place.dataset.category ?? '', filter));
      buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      places.forEach((place) => place.setAttribute('aria-hidden', String(!matching.includes(place))));
      if (status) status.textContent = filterStatus(matching.length, button.textContent ?? '');
    }),
  );
}
