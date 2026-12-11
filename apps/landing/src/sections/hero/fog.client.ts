import { $, finePointer, reduceMotion } from '@/scripts/dom.client';

/**
 * Niebla del hero: se abre al cargar la foto (`is-loaded` en <html>) y luego sigue al scroll (`--fp`, 0 a 1) y al mouse
 * (`--mx`, -1 a 1) con parallax suave. Con movimiento reducido se abre al instante y no se mueve.
 */
export function initFog(): void {
  const root = document.documentElement;
  const hero = $('.hero');
  const openFog = () => root.classList.add('is-loaded');
  if (!hero || reduceMotion.matches) {
    openFog();
    return;
  }

  // Espera a la foto para que la niebla no se abra sobre un fondo vacío; si tarda, se abre igual.
  const image = $<HTMLImageElement>('.hero-photo img', hero);
  const go = () => requestAnimationFrame(() => requestAnimationFrame(openFog));
  if (!image || image.complete) {
    go();
  } else {
    image.addEventListener('load', go, { once: true });
    image.addEventListener('error', go, { once: true });
    setTimeout(go, 1200);
  }

  let mouseX = 0;
  let progress = 0;
  let painting = false;
  const paint = () => {
    painting = false;
    hero.style.setProperty('--mx', mouseX.toFixed(3));
    hero.style.setProperty('--fp', progress.toFixed(3));
  };
  const queue = () => {
    if (painting) return;
    painting = true;
    requestAnimationFrame(paint);
  };
  const onScroll = () => {
    progress = Math.min(1, Math.max(0, scrollY / (hero.offsetHeight * 0.8)));
    queue();
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (finePointer.matches) {
    hero.addEventListener(
      'pointermove',
      (event) => {
        const box = hero.getBoundingClientRect();
        mouseX = (((event as PointerEvent).clientX - box.left) / box.width - 0.5) * 2;
        queue();
      },
      { passive: true },
    );
  }
}
