import { describe, expect, it } from 'vitest';
import { isActive, SECTIONS, currentSection } from '@/features/agencies/model/navigation';

describe('SECCIONES', () => {
  it('Resumen, Planes, Ventas, Estadísticas, Liquidaciones y Cuenta para dispersiones, en ese orden', () => {
    expect(SECTIONS.map((s) => [s.label, s.path])).toEqual([
      ['Resumen', '/dashboard'],
      ['Planes', '/planes'],
      ['Ventas', '/ventas'],
      ['Estadísticas', '/estadisticas'],
      ['Liquidaciones', '/liquidaciones'],
      ['Cuenta para dispersiones', '/cuenta-dispersiones'],
    ]);
    expect(SECTIONS.every((s) => s.icon.length > 0)).toBe(true);
  });
});

describe('esActiva / seccionActual', () => {
  it('una sección está activa en su ruta y en las que cuelgan de ella', () => {
    expect(isActive('/planes', '/planes')).toBe(true);
    expect(isActive('/planes/nuevo', '/planes')).toBe(true);
    expect(isActive('/liquidaciones/liq-1', '/liquidaciones')).toBe(true);
  });

  it('no se confunde por prefijo de texto', () => {
    expect(isActive('/planes-viejos', '/planes')).toBe(false);
    expect(isActive('/ventas', '/planes')).toBe(false);
  });

  it('seccionActual devuelve la sección de la ruta, o null fuera del menú', () => {
    expect(currentSection('/planes/editar/p1')?.label).toBe('Planes');
    expect(currentSection('/cuenta-dispersiones')?.label).toBe('Cuenta para dispersiones');
    expect(currentSection('/onboarding')).toBeNull();
    expect(currentSection('/')).toBeNull();
  });
});
