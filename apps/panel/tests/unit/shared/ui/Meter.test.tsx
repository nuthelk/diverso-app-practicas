import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Meter from '@/shared/ui/Meter';

afterEach(cleanup);

const fill = () => screen.getByRole('meter').firstElementChild as HTMLElement;

describe('Meter', () => {
  it('es un medidor con el nombre que da quien lo usa, su valor y su tope', () => {
    render(<Meter value={9} max={12} label="9 de 12 cupos vendidos" />);
    const meter = screen.getByRole('meter', { name: '9 de 12 cupos vendidos' });
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('12');
    expect(meter.getAttribute('aria-valuenow')).toBe('9');
  });

  it('el relleno es la proporción del tope, en tinta; solo el cupo lleno usa el acento', () => {
    render(<Meter value={9} max={12} label="Cupos" />);
    expect(fill().style.width).toBe('75%');
    expect(fill().classList.contains('bg-ink')).toBe(true);
    expect(fill().classList.contains('bg-accent')).toBe(false);
    cleanup();
    render(<Meter value={12} max={12} label="Cupos" />);
    expect(fill().style.width).toBe('100%');
    expect(fill().classList.contains('bg-accent')).toBe(true);
  });

  it('un cero real queda vacío y un exceso no se sale de la barra', () => {
    render(<Meter value={0} max={12} label="Cupos" />);
    expect(fill().style.width).toBe('0%');
    cleanup();
    render(<Meter value={15} max={12} label="Cupos" />);
    expect(fill().style.width).toBe('100%');
    expect(fill().classList.contains('bg-accent')).toBe(true);
  });

  it('sin tope (0) queda vacía y nunca «llena»', () => {
    render(<Meter value={0} max={0} label="Cupos" />);
    expect(fill().style.width).toBe('0%');
    expect(fill().classList.contains('bg-accent')).toBe(false);
  });

  it('la versión grande es más alta', () => {
    render(<Meter value={1} max={2} label="Cupos" />);
    const height = (el: HTMLElement) => ['h-1.5', 'h-2'].find((c) => el.classList.contains(c));
    expect(height(screen.getByRole('meter'))).toBe('h-1.5');
    cleanup();
    render(<Meter value={1} max={2} label="Cupos" size="lg" />);
    expect(height(screen.getByRole('meter'))).toBe('h-2');
  });
});
