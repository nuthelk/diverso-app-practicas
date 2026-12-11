import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import Avatar from '@/shared/ui/Avatar';

afterEach(cleanup);

describe('Avatar', () => {
  it('Avatar: iniciales en la sans de la interfaz, helecho de fondo y esquina brote', () => {
    const { container } = render(<Avatar initials="Río y Selva Colombia" />);
    const avatar = container.firstElementChild as HTMLElement;
    expect(avatar.textContent).toBe('RY');
    expect(avatar.className).not.toContain('font-titulo');
    expect(avatar.className).toContain('bg-primary');
    expect(avatar.className).toContain('rounded-block');
  });

  it('redondo (round) es un círculo: para el avatar del botón de la cuenta', () => {
    const { container } = render(<Avatar initials="Río y Selva Colombia" round />);
    const avatar = container.firstElementChild as HTMLElement;
    expect(avatar.className).toContain('rounded-full');
    expect(avatar.className).not.toContain('rounded-block');
  });
});
