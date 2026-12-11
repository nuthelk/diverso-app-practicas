import { $, $$, reduceMotion } from '@/scripts/dom.client';

/** Carrusel «La app por dentro»: desliza con scroll-snap; los botones avanzan una pantalla y el teclado usa las flechas sobre la pista. */
export function initCarousel(): void {
  const track = $('#carousel-track');
  const prev = $<HTMLButtonElement>('.carousel-btn[data-dir="-1"]');
  const next = $<HTMLButtonElement>('.carousel-btn[data-dir="1"]');
  const now = $('#carousel-now');
  const slides = track ? $$('.slide', track) : [];
  if (!track || !prev || !next || !now || !slides.length) return;

  const step = () => slides[0]!.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 20);
  const update = () => {
    const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = atEnd;
    now.textContent = String(atEnd ? slides.length : Math.min(slides.length, Math.round(track.scrollLeft / step()) + 1));
  };
  [prev, next].forEach((button) =>
    button.addEventListener('click', () => {
      track.scrollBy({ left: Number(button.dataset.dir) * step(), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }),
  );
  track.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
}
