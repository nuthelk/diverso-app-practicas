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
    expect(avatar.className).toContain('bg-helecho');
    expect(avatar.className).toContain('rounded-brote');
  });
});
