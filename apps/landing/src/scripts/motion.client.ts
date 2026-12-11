import { $$, reduceMotion } from './dom.client';

const tweens = new WeakMap<Element, number>();

/** Cuenta de `from` a `to` en `ms` milisegundos y escribe el texto con `format`; con movimiento reducido salta al final. */
export function tween(el: Element, from: number, to: number, ms: number, format: (value: number) => string): void {
  const id = (tweens.get(el) ?? 0) + 1;
  tweens.set(el, id);
  if (reduceMotion.matches || from === to) {
    el.textContent = format(to);
    return;
  }
  const start = performance.now();
  const frame = (now: number) => {
    if (tweens.get(el) !== id) return; // otra animación tomó el elemento
    const k = Math.min(1, (now - start) / ms);
    el.textContent = format(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function onceVisible(elements: Element[], threshold: number, callback: (el: Element) => void): void {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        callback(entry.target);
      });
    },
    { threshold, rootMargin: '0px 0px -6% 0px' },
  );
  elements.forEach((el) => io.observe(el));
}

/**
 * Entradas al hacer scroll (`[data-reveal]`), brillo único de las insignias «Verificada RNT» y números que cuentan
 * hacia arriba (`[data-count]`). Con movimiento reducido no hace nada: el HTML ya trae todo visible y con su valor final.
 */
export function initReveal(): void {
  if (reduceMotion.matches) return;
  $$('[data-reveal]').forEach((el) => {
    const siblings = [...(el.parentElement?.children ?? [])].filter((child) => child.hasAttribute('data-reveal'));
    el.style.setProperty('--i', String(Math.min(siblings.indexOf(el), 4)));
  });
  document.documentElement.classList.add('reveal-on');
  onceVisible($$('[data-reveal]'), 0.12, (el) => el.classList.add('is-in'));
  onceVisible($$('.badge-rnt'), 0.8, (el) => el.classList.add('is-seen'));
  $$('[data-count]').forEach((el) => {
    el.textContent = '0';
  });
  onceVisible($$('[data-count]'), 0.8, (el) =>
    tween(el, 0, Number((el as HTMLElement).dataset.count), 1200, (value) => String(Math.round(value))),
  );
}
