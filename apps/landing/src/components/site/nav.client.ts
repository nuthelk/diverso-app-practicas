import { $, $$ } from '@/scripts/dom.client';

/** Menú compacto en pantallas angostas: el botón abre y cierra; un enlace o Escape lo cierran. */
export function initNav(): void {
  const nav = $('#nav');
  const toggle = $<HTMLButtonElement>('.nav-toggle');
  if (!nav || !toggle) return;
  const setMenu = (open: boolean) => {
    nav.toggleAttribute('data-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => setMenu(!nav.hasAttribute('data-open')));
  $$('.nav-links a', nav).forEach((link) => link.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.hasAttribute('data-open')) {
      setMenu(false);
      toggle.focus();
    }
  });
}
