import { describe, expect, it } from 'vitest';
import { popoverPlacement } from '@/shared/ui/popover-placement';

const VIEWPORT = { width: 1024, height: 768 };
const trigger = (top: number, left = 100, width = 200, height = 44) => ({ top, bottom: top + height, left, width });

describe('popoverPlacement · arriba o abajo', () => {
  it('con espacio debajo se abre debajo del botón, a 6 px, con el alto tope de 240 px', () => {
    const p = popoverPlacement(trigger(100), { width: 150, height: 300 }, VIEWPORT);
    expect(p).toMatchObject({ side: 'below', top: 150, bottom: undefined, maxHeight: 240 });
  });

  it('una lista corta usa solo lo que mide (el tope no la estira)', () => {
    const p = popoverPlacement(trigger(100), { width: 150, height: 90 }, VIEWPORT);
    expect(p.side).toBe('below');
    expect(p.maxHeight).toBe(240); // es un tope, no un alto fijo
  });

  it('sin espacio debajo se voltea hacia arriba y se ancla al borde superior del botón', () => {
    const p = popoverPlacement(trigger(680), { width: 150, height: 200 }, VIEWPORT);
    expect(p.side).toBe('above');
    expect(p.top).toBeUndefined();
    expect(p.bottom).toBe(768 - 680 + 6);
    expect(p.maxHeight).toBe(240);
  });

  it('si la lista cabe debajo no se voltea aunque arriba haya más espacio', () => {
    const p = popoverPlacement(trigger(500), { width: 150, height: 120 }, VIEWPORT);
    expect(p.side).toBe('below');
  });

  it('si no cabe en ningún lado elige el lado con más espacio y recorta el alto a ese espacio', () => {
    const small = { width: 1024, height: 300 };
    const below = popoverPlacement(trigger(60), { width: 150, height: 400 }, small);
    expect(below.side).toBe('below');
    expect(below.maxHeight).toBe(300 - 104 - 6 - 8);
    const above = popoverPlacement(trigger(200), { width: 150, height: 400 }, small);
    expect(above.side).toBe('above');
    expect(above.maxHeight).toBe(200 - 6 - 8);
  });
});

describe('popoverPlacement · ancho y borde', () => {
  it('nunca es más angosta que el botón y arranca en su borde izquierdo', () => {
    const p = popoverPlacement(trigger(100, 300, 260), { width: 120, height: 100 }, VIEWPORT);
    expect(p.minWidth).toBe(260);
    expect(p.left).toBe(300);
  });

  it('si se saldría por la derecha se corre hacia adentro (con 8 px de margen)', () => {
    const p = popoverPlacement(trigger(100, 900, 100), { width: 220, height: 100 }, VIEWPORT);
    expect(p.left).toBe(1024 - 8 - 220);
  });

  it('nunca empieza fuera del borde izquierdo', () => {
    const p = popoverPlacement(trigger(100, -40, 100), { width: 120, height: 100 }, VIEWPORT);
    expect(p.left).toBe(8);
  });
});
