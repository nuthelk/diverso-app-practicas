import { describe, expect, it } from 'vitest';
import {
  GUTTER_MIN,
  hasGutterPath,
  legProgress,
  planGuidePath,
  pointAtDistance,
  pointAtProgress,
  type Point,
} from '@/components/site/hummingbird-guide/guide-path';

// Paradas como las de la página: junto al contenedor, que empieza donde termina el margen (`gutter`) más 27 px.
const perchesFor = (gutter: number, ys: number[]): Point[] => ys.map((y) => ({ x: gutter + 27, y }));
const Y = [400, 1200, 2000];

describe('hasGutterPath', () => {
  it('exige un margen de al menos 72 px', () => {
    expect(GUTTER_MIN).toBe(72);
    expect(hasGutterPath(71)).toBe(false);
    expect(hasGutterPath(72)).toBe(true);
  });
});

describe('planGuidePath', () => {
  it('con un margen de 60 px no hay trazo', () => {
    expect(planGuidePath(perchesFor(60, Y), 60)).toEqual([]);
  });

  it('con un margen de 140 px hay un tramo entre cada par de paradas', () => {
    expect(planGuidePath(perchesFor(140, Y), 140)).toHaveLength(2);
  });

  it('sin al menos dos paradas no hay tramos', () => {
    expect(planGuidePath(perchesFor(140, [400]), 140)).toEqual([]);
  });

  it('el trazo baja por el margen: lejos de las paradas nunca sale de él', () => {
    const gutter = 140;
    const perches = perchesFor(gutter, Y);
    const legs = planGuidePath(perches, gutter);
    legs.forEach((leg, i) => {
      const from = perches[i]!;
      const to = perches[i + 1]!;
      for (let distance = 0; distance <= leg.length; distance += 5) {
        const p = pointAtDistance(leg, distance);
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(from.x);
        // Más de 150 px por encima o por debajo de una parada solo queda el recorrido vertical por el margen.
        if (p.y > from.y + 150 && p.y < to.y - 150) {
          expect(p.x).toBeLessThanOrEqual(gutter);
        }
      }
    });
  });

  it('describe cada tramo con un path SVG de tres curvas', () => {
    const [leg] = planGuidePath(perchesFor(140, Y), 140);
    expect(leg!.d).toMatch(/^M167 400 C.*C.*C/);
  });
});

describe('pointAtProgress', () => {
  const gutter = 140;
  const perches = perchesFor(gutter, Y);
  const legs = planGuidePath(perches, gutter);

  it('con progreso 0 está en la primera parada', () => {
    const p = pointAtProgress(legs[0]!, 0);
    expect(p.x).toBeCloseTo(perches[0]!.x, 6);
    expect(p.y).toBeCloseTo(perches[0]!.y, 6);
  });

  it('con progreso 1 está en la última parada', () => {
    const p = pointAtProgress(legs[legs.length - 1]!, 1);
    expect(p.x).toBeCloseTo(perches[perches.length - 1]!.x, 6);
    expect(p.y).toBeCloseTo(perches[perches.length - 1]!.y, 6);
  });

  it('avanza sin retroceder en vertical', () => {
    const leg = legs[0]!;
    let previous = -Infinity;
    for (let u = 0; u <= 1; u += 0.05) {
      const { y } = pointAtProgress(leg, u);
      expect(y).toBeGreaterThanOrEqual(previous - 20); // la curva sale un poco por encima de la parada
      previous = y;
    }
  });

  it('fuera de 0 a 1 se queda en los extremos', () => {
    expect(pointAtProgress(legs[0]!, -1)).toEqual(pointAtProgress(legs[0]!, 0));
    expect(pointAtProgress(legs[0]!, 2)).toEqual(pointAtProgress(legs[0]!, 1));
  });
});

describe('legProgress', () => {
  it('es 0 mientras el colibrí sigue posado y 1 al llegar a la siguiente parada', () => {
    expect(legProgress(500, 400, 1200)).toBe(0); // dentro de los 200 px de reposo
    expect(legProgress(1200, 400, 1200)).toBe(1);
    expect(legProgress(5000, 400, 1200)).toBe(1);
  });

  it('crece con el scroll entre el reposo y la siguiente parada', () => {
    expect(legProgress(800, 400, 1200)).toBeGreaterThan(0);
    expect(legProgress(800, 400, 1200)).toBeLessThan(1);
  });
});
