import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import Topography from '@/shared/ui/Topography';

afterEach(cleanup);

const PEAKS = [
  { x: 100, y: 80, r0: 10, rings: 5, step: 20, highlight: [1, 3] },
  { x: 300, y: 200, r0: 12, rings: 3 },
];

const paths = (container: HTMLElement) => [...container.querySelectorAll('path')];
const draw = (props: Partial<Parameters<typeof Topography>[0]> = {}) =>
  render(<Topography width={400} height={300} peaks={PEAKS} {...props} />);

describe('Topography', () => {
  it('es decorativa: el lector de pantalla no la ve ni la enfoca', () => {
    const { container } = draw();
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(container.textContent).toBe('');
  });

  it('el lienzo sale de width y height y se recorta para llenar su contenedor', () => {
    const { container } = draw();
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 400 300');
    expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid slice');
  });

  it('dibuja un anillo por cada anillo de cada pico, cada uno una curva suave cerrada', () => {
    const { container } = draw();
    expect(paths(container)).toHaveLength(8);
    for (const path of paths(container)) {
      expect(path.getAttribute('d')).toMatch(/^M[\d.,-]+(C[\d.,\s-]+)+Z$/);
      expect(path.getAttribute('fill')).toBeNull();
      expect(path.getAttribute('class')).toContain('fill-none');
    }
  });

  it('con la misma semilla dibuja siempre lo mismo y con otra semilla, otras curvas', () => {
    const d = (container: HTMLElement) => paths(container).map((p) => p.getAttribute('d'));
    const first = d(draw({ seed: 21 }).container);
    cleanup();
    expect(d(draw({ seed: 21 }).container)).toEqual(first);
    cleanup();
    expect(d(draw({ seed: 22 }).container)).not.toEqual(first);
  });

  it('resalta con el acento solo los anillos indicados', () => {
    const { container } = draw();
    const highlighted = paths(container).filter((p) => p.getAttribute('class')?.includes('stroke-accent-bright'));
    expect(highlighted).toHaveLength(2);
    expect(paths(container).slice(0, 5).map((p) => p.getAttribute('class')?.includes('stroke-accent-bright'))).toEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
  });

  it('un pico sin anillos indicados dibuja 8 y la clase de quien lo usa llega al svg', () => {
    const { container } = draw({ peaks: [{ x: 10, y: 10, r0: 5 }], className: 'absolute inset-0 size-full' });
    expect(paths(container)).toHaveLength(8);
    expect(container.querySelector('svg')!.getAttribute('class')).toContain('absolute inset-0 size-full');
  });
});
