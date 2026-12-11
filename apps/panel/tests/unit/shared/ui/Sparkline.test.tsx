import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import Sparkline from '@/shared/ui/Sparkline';

afterEach(cleanup);

const paths = (container: HTMLElement) => [...container.querySelectorAll('path')];

describe('Sparkline', () => {
  it('es decorativa: el lector de pantalla no la ve ni la enfoca', () => {
    const { container } = render(<Sparkline values={[4, 5, 4, 6]} />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(container.textContent).toBe('');
  });

  it('dibuja una curva suave (Bézier cúbicas) con un tramo por cada par de puntos', () => {
    const { container } = render(<Sparkline values={[4, 5, 4, 6, 5]} />);
    const line = paths(container).find((p) => p.getAttribute('fill') === 'none')!;
    expect(line.getAttribute('d')).toMatch(/^M[\d.]+,[\d.]+(C[\d.,\s-]+){4}$/);
    expect(line.getAttribute('d')?.match(/C/g)).toHaveLength(4);
  });

  it('el área tenue cierra la curva contra la base del dibujo', () => {
    const { container } = render(<Sparkline values={[1, 2, 3]} />);
    const area = paths(container).find((p) => p.getAttribute('fill') === 'currentColor')!;
    expect(area.getAttribute('d')).toMatch(/L200,28L0,28Z$/);
  });

  it('el valor más alto queda arriba y el más bajo abajo, con aire en los extremos', () => {
    const { container } = render(<Sparkline values={[10, 30, 20]} />);
    const d = paths(container).find((p) => p.getAttribute('fill') === 'none')!.getAttribute('d')!;
    const [startY, peakY] = [/^M0\.0,([\d.]+)/.exec(d)![1], /100\.0,([\d.]+)C?/.exec(d)![1]].map(Number);
    expect(startY).toBe(26); // el mínimo: 2 de aire sobre la base de 28
    expect(peakY).toBe(2); // el máximo: 2 de aire bajo el borde
  });

  it('una serie sin cambios es una línea recta, no un error', () => {
    const { container } = render(<Sparkline values={[7, 7, 7]} />);
    const d = paths(container).find((p) => p.getAttribute('fill') === 'none')!.getAttribute('d')!;
    expect(new Set([...d.matchAll(/,([\d.]+)/g)].map((m) => m[1]))).toEqual(new Set(['26.0']));
  });

  it('con menos de dos puntos o un valor que no es número no dibuja nada', () => {
    expect(render(<Sparkline values={[]} />).container.innerHTML).toBe('');
    expect(render(<Sparkline values={[3]} />).container.innerHTML).toBe('');
    expect(render(<Sparkline values={[1, Number.NaN, 3]} />).container.innerHTML).toBe('');
  });

  it('acepta la clase con la que el llamador le da tamaño y color', () => {
    const { container } = render(<Sparkline values={[1, 2]} className="h-10 text-accent" />);
    const svg = container.querySelector('svg')!;
    expect(svg.classList.contains('h-10')).toBe(true);
    expect(svg.classList.contains('text-accent')).toBe(true);
  });
});
