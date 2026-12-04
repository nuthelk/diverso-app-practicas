import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { pickActiveSection } from '../model/plan-form-sections';

/**
 * La línea de lectura, en px desde arriba de la ventana: bajo la barra del panel (60 px) y la sección elegida en el
 * índice (queda a 80 px), pero antes de la siguiente (cada tarjeta mide al menos ~180 px).
 */
export const READING_LINE = 200;

/** Lo que hace la persona para desplazarse ella misma: suelta la sección elegida en el índice. */
const USER_SCROLL_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * La sección que se está leyendo (`active`), para resaltarla en el índice. Un `IntersectionObserver` con una franja de
 * 1 px a la altura de la línea de lectura avisa cada vez que el borde de una sección (`ids`, en el orden del
 * formulario) la cruza; otro, si se ve el final de la página (`end`). En cada aviso se miden las secciones y
 * `pickActiveSection` decide (no se escucha cada `scroll`). Sin `IntersectionObserver` (jsdom) la actual es la
 * primera o la elegida.
 *
 * `activate(id)` la marca al elegirla en el índice y la mantiene mientras la página se desplaza hacia ella (el
 * desplazamiento suave cruza otras secciones, y una sección corta del final nunca llega a la línea), hasta que la
 * persona se desplace por su cuenta (rueda, toque, clic o tecla).
 */
export function useSectionSpy<T extends string>(
  ids: readonly T[],
  end: RefObject<Element | null>,
): { active: T; activate: (id: T) => void } {
  const [active, setActive] = useState<T>(ids[0]!);
  /** Hay una sección elegida en el índice: el desplazamiento no la cambia. */
  const pinned = useRef(false);

  useEffect(() => {
    const release = () => {
      pinned.current = false;
    };
    for (const type of USER_SCROLL_EVENTS) window.addEventListener(type, release, { capture: true, passive: true });
    return () => {
      for (const type of USER_SCROLL_EVENTS) window.removeEventListener(type, release, { capture: true });
    };
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    let atEnd = false;
    const update = () => {
      if (pinned.current) return;
      const tops = ids.flatMap((id) => {
        const element = document.getElementById(id);
        return element ? [[id, element.getBoundingClientRect().top] as const] : [];
      });
      if (tops.length > 0) setActive(pickActiveSection(tops, READING_LINE, atEnd));
    };

    // La franja depende del alto de la ventana: se vuelve a armar al cambiarlo (una vez por cuadro).
    let sections: IntersectionObserver | null = null;
    const observeSections = () => {
      sections?.disconnect();
      const below = Math.max(0, window.innerHeight - READING_LINE - 1);
      sections = new IntersectionObserver(update, { rootMargin: `-${READING_LINE}px 0px -${below}px 0px` });
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element) sections.observe(element);
      }
    };
    observeSections();
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(observeSections);
    };
    window.addEventListener('resize', onResize);

    const bottom = new IntersectionObserver((entries) => {
      atEnd = entries.at(-1)?.isIntersecting ?? atEnd;
      update();
    });
    if (end.current) bottom.observe(end.current);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      sections?.disconnect();
      bottom.disconnect();
    };
  }, [ids, end]);

  const activate = useCallback((id: T) => {
    pinned.current = true;
    setActive(id);
  }, []);

  return { active, activate };
}
