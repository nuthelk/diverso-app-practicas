import { describe, expect, it } from 'vitest';
import { currentSection, isActive, type NavItem } from '@/shared/ui/rail/navigation';

const SECTIONS: NavItem[] = [
  { path: '/planes', label: 'Planes', icon: 'M0 0' },
  { path: '/liquidaciones', label: 'Liquidaciones', icon: 'M0 0' },
];

describe('isActive / currentSection', () => {
  it('una sección está activa en su ruta y en las que cuelgan de ella', () => {
    expect(isActive('/planes', '/planes')).toBe(true);
    expect(isActive('/planes/nuevo', '/planes')).toBe(true);
    expect(isActive('/liquidaciones/liq-1', '/liquidaciones')).toBe(true);
  });

  it('no se confunde por prefijo de texto', () => {
    expect(isActive('/planes-viejos', '/planes')).toBe(false);
    expect(isActive('/ventas', '/planes')).toBe(false);
  });

  it('currentSection devuelve la sección de la ruta entre las que se le pasan, o null fuera del menú', () => {
    expect(currentSection(SECTIONS, '/planes/editar/p1')?.label).toBe('Planes');
    expect(currentSection(SECTIONS, '/liquidaciones')?.label).toBe('Liquidaciones');
    expect(currentSection(SECTIONS, '/onboarding')).toBeNull();
    expect(currentSection(SECTIONS, '/')).toBeNull();
    expect(currentSection([], '/planes')).toBeNull();
  });
});
