import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import Avatar from '@/shared/ui/Avatar';

afterEach(cleanup);

const avatarOf = (ui: React.ReactElement) => render(ui).container.firstElementChild as HTMLElement;

describe('Avatar', () => {
  it('Avatar: iniciales en la sans de la interfaz, tinta de fondo y esquina de bloque', () => {
    const avatar = avatarOf(<Avatar initials="Río y Selva Colombia" />);
    expect(avatar.textContent).toBe('RY');
    expect(avatar.className).not.toContain('font-titulo');
    expect(avatar.className).toContain('bg-primary');
    expect(avatar.className).toContain('rounded-block');
  });

  it('redondo (round) es un círculo: para el avatar del botón de la cuenta', () => {
    const avatar = avatarOf(<Avatar initials="Río y Selva Colombia" round />);
    expect(avatar.className).toContain('rounded-full');
    expect(avatar.className).not.toContain('rounded-block');
  });

  it('sin iniciales muestra «?»', () => {
    expect(avatarOf(<Avatar initials="" />).textContent).toBe('?');
  });

  it.each([
    ['green', 'bg-tint-green', 'text-tint-green-ink'],
    ['blue', 'bg-tint-blue', 'text-tint-blue-ink'],
    ['amber', 'bg-tint-amber', 'text-tint-amber-ink'],
    ['rose', 'bg-tint-rose', 'text-tint-rose-ink'],
  ] as const)('el tono «%s» es el par de fondo y tinta del tinte', (tone, background, ink) => {
    const avatar = avatarOf(<Avatar initials="Laura Restrepo" tone={tone} />);
    expect(avatar.className).toContain(background);
    expect(avatar.className).toContain(ink);
    expect(avatar.className).not.toContain('bg-primary');
  });

  it('el tono «neutral» es el fondo hundido', () => {
    expect(avatarOf(<Avatar initials="Laura Restrepo" tone="neutral" />).className).toContain('bg-sunken');
  });

  it('«auto» elige un tinte según el nombre y es siempre el mismo para el mismo nombre', () => {
    const first = avatarOf(<Avatar initials="Laura Restrepo" tone="auto" />);
    expect(first.className).toMatch(/bg-tint-(green|blue|amber|rose)/);
    expect(first.className).not.toContain('bg-primary');
    cleanup();
    const again = avatarOf(<Avatar initials="Laura Restrepo" tone="auto" />);
    expect(again.className).toBe(first.className);
  });

  it('«auto» reparte los nombres entre los cuatro tintes (no todos del mismo color)', () => {
    const names = ['Laura Restrepo', 'Andrés Gómez', 'Camila Ospina', 'Río y Selva', 'Comuna 13', 'EcoAndes Viajes', 'Mateo Ríos', 'Sofía Pérez'];
    const tints = names.map((name) => {
      const avatar = avatarOf(<Avatar initials={name} tone="auto" />);
      cleanup();
      return /bg-tint-(\w+)/.exec(avatar.className)![1];
    });
    expect(new Set(tints).size).toBeGreaterThan(1);
  });
});
