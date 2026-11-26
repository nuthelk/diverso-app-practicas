import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import Logo from '@/shared/ui/Logo';

function renderLogo(props: { size?: number; className?: string } = {}): HTMLElement {
  const { container } = render(<Logo {...props} />);
  return container.firstElementChild as HTMLElement;
}

describe('Logo', () => {
  it('mide 22 px por defecto y es decorativo', () => {
    const el = renderLogo();
    const style = el.getAttribute('style') ?? '';
    expect(style).toContain('width: 22px');
    expect(style).toContain('height: 22px');
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });

  it('respeta el tamaño y la clase del llamador', () => {
    const el = renderLogo({ size: 28, className: 'text-white' });
    const style = el.getAttribute('style') ?? '';
    expect(style).toContain('width: 28px');
    expect(style).toContain('height: 28px');
    expect(el.className).toContain('text-white');
  });

  it('pinta la máscara del colibrí con el color del texto', () => {
    const style = renderLogo().getAttribute('style') ?? '';
    expect(style.toLowerCase()).toContain('background-color: currentcolor');
    expect(style).toContain('mask: url(/logo_diverso.png)');
  });

  it('la máscara servida es la misma que la de la app del viajero', () => {
    // `public/` de Vite es el `static/` de SvelteKit.
    const panel = readFileSync('public/logo_diverso.png');
    const reference = readFileSync('../viajero/assets/logo_diverso.png');
    expect(panel.equals(reference)).toBe(true);
  });

  it('ya no dibuja la golondrina en SVG', () => {
    expect(renderLogo().querySelector('svg, path')).toBeNull();
  });
});
