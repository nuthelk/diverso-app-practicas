const WIDTH = 200;
const HEIGHT = 28;
/** Aire arriba y abajo para que el trazo no se corte en los extremos. */
const PADDING = 2;

type Point = [number, number];

/** Curva suave (Catmull-Rom abierta, en Bézier cúbicas) por todos los puntos, para que la tendencia no se vea dentada. */
function smoothLine(points: Point[]): string {
  const fixed = (n: number) => n.toFixed(1);
  let line = `M${fixed(points[0][0])},${fixed(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];
    const c1: Point = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Point = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    line += `C${fixed(c1[0])},${fixed(c1[1])} ${fixed(c2[0])},${fixed(c2[1])} ${fixed(p2[0])},${fixed(p2[1])}`;
  }
  return line;
}

/**
 * Línea de tendencia mínima para una cifra: una serie de números dibujada como curva suave con su área tenue debajo.
 * Es decorativa (`aria-hidden`): el cambio con palabras va en la propia cifra. Toma el color del texto (`currentColor`) y
 * se estira a lo ancho; con menos de dos puntos (o un valor que no es número) no dibuja nada.
 */
export default function Sparkline({ values, className = 'h-7.5' }: { values: number[]; className?: string }) {
  if (values.length < 2 || !values.every(Number.isFinite)) return null;

  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const step = WIDTH / (values.length - 1);
  const points = values.map((v, i): Point => [i * step, HEIGHT - PADDING - ((v - min) / range) * (HEIGHT - 2 * PADDING)]);
  const line = smoothLine(points);

  return (
    <svg
      className={`block w-full overflow-visible ${className}`}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d={`${line}L${WIDTH},${HEIGHT}L0,${HEIGHT}Z`} fill="currentColor" opacity={0.1} stroke="none" />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
