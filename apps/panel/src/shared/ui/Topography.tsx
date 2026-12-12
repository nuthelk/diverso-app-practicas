export interface TopographyPeak {
  x: number;
  y: number;
  /** Radio del primer anillo. */
  r0: number;
  /** Cuántos anillos rodean el pico (8 por defecto). */
  rings?: number;
  /** Lo que crece el radio de un anillo al siguiente (22 por defecto). */
  step?: number;
  /** Índices (desde 0, del anillo más cercano al pico) de los anillos que se pintan con el acento. */
  highlight?: number[];
}

type Point = [number, number];

/** Generador pseudoaleatorio con semilla (mulberry32): la misma semilla da siempre las mismas curvas. */
function random(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Puntos de control de cada anillo: los que bastan para que la curva se vea fina. */
const POINTS = 44;

const round = (value: number) => Math.round(value * 10) / 10;

/** Curva cerrada y suave (Catmull-Rom cerrada, en Bézier cúbicas) por todos los puntos. */
function closedCurve(points: Point[]): string {
  const count = points.length;
  let path = `M${round(points[0][0])},${round(points[0][1])}`;
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    const c1: Point = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Point = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    path += `C${round(c1[0])},${round(c1[1])} ${round(c2[0])},${round(c2[1])} ${round(p2[0])},${round(p2[1])}`;
  }
  return `${path}Z`;
}

/** Los anillos de todos los picos: cada pico tiene su propia deformación y se agranda anillo a anillo. */
function ringsOf(peaks: TopographyPeak[], seed: number) {
  const rand = random(seed);
  return peaks.flatMap((peak) => {
    const waves = [2, 3, 5].map((k) => ({ k, amp: (rand() * 0.1 + 0.05) / (k / 2), phase: rand() * Math.PI * 2 }));
    return Array.from({ length: peak.rings ?? 8 }, (_, ring) => {
      const radius = peak.r0 + ring * (peak.step ?? 22);
      const curve = Array.from({ length: POINTS }, (_, i): Point => {
        const angle = (i / POINTS) * Math.PI * 2;
        const scale = waves.reduce((sum, wave) => sum + wave.amp * Math.sin(wave.k * angle + wave.phase + ring * 0.21), 1);
        return [peak.x + Math.cos(angle) * radius * scale * 1.18, peak.y + Math.sin(angle) * radius * scale];
      });
      return { d: closedCurve(curve), highlighted: (peak.highlight ?? []).includes(ring) };
    });
  });
}

/**
 * Curvas de nivel concéntricas alrededor de uno o varios picos: el motivo de marca de las superficies `hero`. Es
 * decorativa (`aria-hidden`) y se estira para llenar su contenedor (`width` y `height` solo fijan el lienzo y su
 * proporción; con `preserveAspectRatio="slice"` recorta en vez de deformar). Las curvas son deterministas: la misma
 * `seed` da siempre el mismo dibujo. Los anillos van en la línea tenue del bloque oscuro y los resaltados, en el acento.
 * Quien la usa la posiciona con `className` (por ejemplo `absolute inset-0 -z-10`).
 */
export default function Topography({
  width,
  height,
  peaks,
  seed = 7,
  className = 'absolute inset-0 -z-10 size-full',
}: {
  width: number;
  height: number;
  peaks: TopographyPeak[];
  seed?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {ringsOf(peaks, seed).map((ring, i) => (
        <path key={i} d={ring.d} className={ring.highlighted ? 'fill-none stroke-accent-bright/55' : 'fill-none stroke-hero-line'} />
      ))}
    </svg>
  );
}
