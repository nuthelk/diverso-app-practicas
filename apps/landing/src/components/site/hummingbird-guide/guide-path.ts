/**
 * Geometría pura del colibrí guía: sin DOM, para poder probarla. `guide.client.ts` mide la página, le pasa las
 * paradas (los antetítulos donde se posa) y dibuja lo que esto calcula.
 *
 * Entre dos paradas consecutivas el trazo sale en horizontal hacia la izquierda (sin rozar el antetítulo), baja por el
 * centro del margen izquierdo en una S suave y entra desde la izquierda en la siguiente parada.
 */

export interface Point {
  x: number;
  y: number;
}

/** Ancho mínimo del margen izquierdo para dibujar el trazo; con menos, solo hay vuelos cortos. */
export const GUTTER_MIN = 72;
/** Píxeles de scroll que el colibrí se queda posado antes de salir volando. */
export const DWELL = 200;

/** Muestras por curva para medir el largo y ubicar puntos; con 48 el error es de centésimas de píxel. */
const SAMPLES_PER_CURVE = 48;

export interface GuideLeg {
  /** El `d` del path SVG que se dibuja en el margen. */
  d: string;
  /** Largo del trazo en píxeles. */
  length: number;
  /** Polilínea fina del trazo, de la parada de salida a la de llegada. */
  points: Point[];
  /** Distancia acumulada de cada punto desde la salida; `cumulative[0]` es 0 y el último es `length`. */
  cumulative: number[];
}

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const hasGutterPath = (gutter: number): boolean => gutter >= GUTTER_MIN;

type Cubic = [Point, Point, Point, Point];

function cubicAt([p0, p1, p2, p3]: Cubic, t: number): Point {
  const k = 1 - t;
  const a = k * k * k, b = 3 * k * k * t, c = 3 * k * t * t, d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

function buildLeg(a: Point, b: Point, gutter: number): GuideLeg {
  const lane = gutter / 2;
  const amp = Math.max(0, Math.min(14, lane - 27));
  const mid = (a.y + b.y) / 2;
  const curves: Cubic[] = [
    [a, { x: a.x - 80, y: a.y - 6 }, { x: lane - amp, y: a.y + 20 }, { x: lane - amp, y: a.y + 150 }],
    [{ x: lane - amp, y: a.y + 150 }, { x: lane - amp, y: mid }, { x: lane + amp, y: mid }, { x: lane + amp, y: b.y - 150 }],
    [{ x: lane + amp, y: b.y - 150 }, { x: lane + amp, y: b.y - 20 }, { x: b.x - 80, y: b.y - 6 }, b],
  ];
  const d =
    `M${a.x} ${a.y} ` +
    curves.map(([, c1, c2, end]) => `C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${end.x} ${end.y}`).join(' ');

  const points: Point[] = [a];
  const cumulative = [0];
  for (const curve of curves) {
    for (let i = 1; i <= SAMPLES_PER_CURVE; i++) {
      const point = cubicAt(curve, i / SAMPLES_PER_CURVE);
      const previous = points[points.length - 1]!;
      points.push(point);
      cumulative.push(cumulative[cumulative.length - 1]! + Math.hypot(point.x - previous.x, point.y - previous.y));
    }
  }
  return { d, length: cumulative[cumulative.length - 1]!, points, cumulative };
}

/**
 * Un tramo entre cada par de paradas consecutivas, en el mismo orden. Sin margen suficiente (`GUTTER_MIN`) o con menos
 * de dos paradas no hay trazo: devuelve una lista vacía.
 */
export function planGuidePath(perches: readonly Point[], gutter: number): GuideLeg[] {
  if (!hasGutterPath(gutter)) return [];
  return perches.slice(1).map((next, i) => buildLeg(perches[i]!, next, gutter));
}

/** Punto del tramo a `distance` píxeles de la salida; fuera de 0 a `length` se queda en los extremos. */
export function pointAtDistance(leg: GuideLeg, distance: number): Point {
  const target = Math.min(leg.length, Math.max(0, distance));
  let i = 1;
  while (i < leg.cumulative.length - 1 && leg.cumulative[i]! < target) i++;
  const from = leg.points[i - 1]!;
  const to = leg.points[i]!;
  const span = leg.cumulative[i]! - leg.cumulative[i - 1]!;
  const t = span === 0 ? 0 : (target - leg.cumulative[i - 1]!) / span;
  return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) };
}

/** Punto del tramo según su avance `u` de 0 (parada de salida) a 1 (parada de llegada). */
export const pointAtProgress = (leg: GuideLeg, u: number): Point => pointAtDistance(leg, leg.length * clamp01(u));

/**
 * Avance 0..1 del vuelo según el scroll: el colibrí se queda posado `DWELL` píxeles (o el 30 % del tramo, si es corto)
 * en su parada y llega a la siguiente cuando el scroll alcanza el disparador de esa parada.
 */
export function legProgress(scroll: number, trigger: number, nextTrigger: number): number {
  const start = trigger + Math.min(DWELL, (nextTrigger - trigger) * 0.3);
  return clamp01((scroll - start) / (nextTrigger - start));
}
