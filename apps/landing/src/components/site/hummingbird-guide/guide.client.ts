import { $, $$, reduceMotion } from '@/scripts/dom.client';
import {
  type GuideLeg,
  type Point,
  clamp01,
  hasGutterPath,
  legProgress,
  lerp,
  planGuidePath,
  pointAtDistance,
} from './guide-path';

/**
 * Colibrí guía. Se posa justo encima del antetítulo (`[data-perch]`) de cada sección clave, nunca sobre el contenido.
 * Si el margen izquierdo de la página es lo bastante ancho, vuela de una sección a la siguiente por un trazo que vive
 * solo en ese margen y se dibuja con el scroll; si no, se despide y aterriza en la siguiente con un vuelo corto.
 * En «Cómo funciona» sigue la línea de recorrido (`.step`).
 */

interface PerchStop extends Point { kind: 'perch'; trigger: number }
interface RouteStop { kind: 'route'; trigger: number }
type Stop = PerchStop | RouteStop;
interface Leg { draw: SVGPathElement; len: number; geometry: GuideLeg }
interface Route { c: Point[]; horizontal: boolean; height: number }
interface Pose extends Point { flip: number; deg: number; perched: boolean; u?: number }

const SVG_NS = 'http://www.w3.org/2000/svg';
const PERCHED_DEG = -10;

export function initGuide(): void {
  if (reduceMotion.matches) return;
  const main = $('#main');
  const bird = $('.guide-bird');
  const svg = $<SVGSVGElement>('.guide-path');
  if (!main || !bird || !svg) return;

  const heads = $$('[data-perch]');
  const steps = $$('.step');
  const wide = matchMedia('(min-width: 720px)');
  let stops: Stop[] = [];
  let legs: (Leg | undefined)[] = [];
  let dark: { top: number; bottom: number }[] = [];
  let route: Route | null = null;
  let mainTop = 0, bw = 46, bh = 49, gutter = 0, current = -1;
  let fresh = false, busy = false, queued = false;
  let landTimer: ReturnType<typeof setTimeout>;
  let resizeTimer: ReturnType<typeof setTimeout>;

  /** Posición de un elemento dentro de <main> sin contar transformaciones (las entradas lo mueven unos px). */
  const offsetIn = (el: HTMLElement): Point => {
    let x = 0, y = 0;
    for (let node: HTMLElement | null = el; node && node !== main; node = node.offsetParent as HTMLElement | null) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    return { x, y };
  };
  const svgPath = (cls: string, d: string) => {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', cls);
    path.setAttribute('d', d);
    svg.append(path);
    return path;
  };

  function build() {
    bw = bird!.offsetWidth;
    bh = bird!.offsetHeight;
    mainTop = main!.getBoundingClientRect().top + scrollY;
    gutter = wide.matches ? ($('.container', main!)?.getBoundingClientRect().left ?? 0) : 0;
    svg!.replaceChildren();
    legs = [];
    // Paradas: una por titular clave (justo encima de su antetítulo) y, tras «Cómo funciona», la línea de recorrido.
    stops = [];
    heads.forEach((el) => {
      const o = offsetIn(el);
      stops.push({ kind: 'perch', trigger: o.y, x: o.x + bw / 2 + 4, y: o.y - bh / 2 - 8 });
      if (el.dataset.perch === 'route') stops.push({ kind: 'route', trigger: o.y });
    });
    route = null;
    const stepsList = $('.steps');
    if (steps.length === 4 && stepsList) {
      const c = steps.map((step) => {
        const o = offsetIn($('.step-n', step)!);
        return { x: o.x + 24, y: o.y + 24 };
      });
      route = { c, horizontal: Math.abs(c[3]!.y - c[0]!.y) < 10, height: stepsList.offsetHeight };
      const stop = stops.find((s) => s.kind === 'route');
      if (stop) stop.trigger = c[0]!.y - 60;
    }
    if (!route) stops = stops.filter((s) => s.kind !== 'route');
    // Zonas donde el colibrí se pinta en claro: la banda de monte oscuro.
    dark = $$('.on-dark', main!).map((el) => ({ top: offsetIn(el).y, bottom: offsetIn(el).y + el.offsetHeight }));
    if (!hasGutterPath(gutter)) return; // sin margen suficiente no hay trazo: solo vuelos cortos
    // Un trazo entre cada par de paradas consecutivas; la geometría la calcula guide-path.ts y aquí solo se dibuja.
    stops.forEach((a, i) => {
      const b = stops[i + 1];
      if (!b || a.kind !== 'perch' || b.kind !== 'perch') return;
      const [geometry] = planGuidePath([a, b], gutter);
      if (!geometry) return;
      svgPath('guide-ghost', geometry.d);
      const draw = svgPath('guide-draw', geometry.d);
      const len = draw.getTotalLength();
      draw.style.strokeDasharray = String(len);
      draw.style.strokeDashoffset = String(len);
      legs[i] = { draw, len, geometry };
    });
  }

  const transform = (x: number, y: number, flip: number, deg: number) =>
    `translate3d(${(x - bw / 2).toFixed(1)}px, ${(y - bh / 2).toFixed(1)}px, 0) scaleX(${flip}) rotate(${deg.toFixed(1)}deg)`;

  /**
   * La línea de recorrido de «Cómo funciona»: avance 0..1 de cada tramo (`--p`) y dónde va el colibrí sobre ella.
   * En vertical (celular) la columna de la línea la ocupan los círculos y el texto empieza pegado a ellos: no hay hueco
   * libre para el colibrí, así que no se dibuja (`null`) y solo avanza la línea.
   */
  function routeAt(r: Route, ref: number): Pose | null {
    const { c, horizontal, height } = r;
    if (horizontal) {
      const t = clamp01((ref - (c[0]!.y - 60)) / (height + 140));
      steps.forEach((step, i) => step.style.setProperty('--p', clamp01(t * 3 - i).toFixed(3)));
      return { x: lerp(c[0]!.x, c[3]!.x, t), y: c[0]!.y - 30 - bh / 2, flip: 1, deg: -6, perched: false };
    }
    const y = Math.min(c[3]!.y, Math.max(c[0]!.y, ref));
    steps.forEach((step, i) => {
      if (i < 3) step.style.setProperty('--p', clamp01((y - c[i]!.y) / (c[i + 1]!.y - c[i]!.y)).toFixed(3));
    });
    return null;
  }

  /** Pose del colibrí en la parada `i`: posado, volando por su trazo hacia la siguiente, o sobre la línea de recorrido. */
  function poseOf(i: number, ref: number, ride: Pose | null): Pose | null {
    const stop = stops[i]!;
    if (stop.kind === 'route') return ride;
    const leg = legs[i];
    const next = stops[i + 1];
    if (leg && next) {
      const u = legProgress(ref, stop.trigger, next.trigger);
      if (u > 0) {
        const at = (distance: number) => pointAtDistance(leg.geometry, distance);
        const here = leg.geometry.length * u;
        const p = at(here), q = at(here + 4), r = at(here - 4);
        const dx = q.x - r.x, dy = q.y - r.y;
        const tilt = Math.max(-26, Math.min(26, (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI));
        const flight = clamp01(Math.min(u, 1 - u) / 0.07); // 0 al posarse, 1 en pleno vuelo
        return { x: p.x, y: p.y, flip: dx < 0 ? -1 : 1, deg: lerp(PERCHED_DEG, tilt, flight), perched: false, u };
      }
    }
    return { x: stop.x, y: stop.y, flip: 1, deg: PERCHED_DEG, perched: true, u: 0 };
  }

  function apply(pose: Pose, glide: boolean) {
    bird!.style.transform = transform(pose.x, pose.y, pose.flip, pose.deg);
    bird!.classList.add('is-on');
    bird!.classList.toggle('is-perched', pose.perched);
    bird!.classList.toggle('is-over-dark', dark.some((band) => pose.y > band.top && pose.y < band.bottom));
    // Vuelo corto de aterrizaje: llega desde arriba a la izquierda.
    if (glide && typeof bird!.animate === 'function') {
      bird!.animate(
        [{ transform: transform(pose.x - 44, pose.y - 28, 1, -22) }, { transform: transform(pose.x, pose.y, pose.flip, pose.deg) }],
        { duration: 900, easing: 'cubic-bezier(.2, .7, .2, 1)' },
      );
    }
  }

  function update() {
    queued = false;
    if (busy || !stops.length) return;
    const ref = scrollY + innerHeight * 0.7 - mainTop; // la línea de lectura: 70 % de la altura de la ventana
    const ride = route ? routeAt(route, ref) : null;
    let idx = -1;
    stops.forEach((s, i) => {
      if (s.trigger <= ref) idx = i;
    });
    if (idx < 0) {
      bird!.classList.remove('is-on');
      current = -1;
    }
    legs.forEach((leg, i) => {
      if (leg) leg.draw.style.strokeDashoffset = idx > i ? '0' : String(leg.len);
    });
    if (idx < 0) return;
    const pose = poseOf(idx, ref, ride);
    if (!pose) {
      // Ruta vertical: sin hueco libre, el colibrí se esconde y reaparece al llegar a la siguiente parada.
      bird!.classList.remove('is-on');
      current = idx;
      return;
    }
    const leg = legs[idx];
    if (leg) leg.draw.style.strokeDashoffset = String(leg.len * (1 - (pose.u ?? 0)));
    if (fresh || current < 0) {
      fresh = false;
      current = idx;
      apply(pose, true);
      return;
    }
    // Mismo tramo del trazo (o misma parada): se mueve sin saltos. Cualquier otro cambio: se despide y aterriza en la nueva parada.
    if (idx === current || (legs[current] && idx === current + 1)) {
      current = idx;
      apply(pose, false);
      return;
    }
    busy = true;
    bird!.classList.remove('is-on');
    clearTimeout(landTimer);
    landTimer = setTimeout(() => {
      busy = false;
      fresh = true;
      schedule();
    }, 380);
  }
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }
  const rebuild = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      build();
      schedule();
    }, 120);
  };

  build();
  update();
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', rebuild);
  new ResizeObserver(rebuild).observe(main);
}
