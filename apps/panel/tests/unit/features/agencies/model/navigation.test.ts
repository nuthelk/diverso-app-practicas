import { describe, expect, it } from 'vitest';
import { isActive, NAV_GROUPS, SECTIONS, TABS, currentSection } from '@/features/agencies/model/navigation';

describe('NAV_GROUPS', () => {
  it('General (Resumen, Planes, Ventas, Estadísticas, Reseñas), «Pagos» y «Agencia», en ese orden', () => {
    expect(NAV_GROUPS.map((g) => [g.label, g.items.map((i) => [i.label, i.path])])).toEqual([
      [
        undefined,
        [
          ['Resumen', '/dashboard'],
          ['Planes', '/planes'],
          ['Ventas', '/ventas'],
          ['Estadísticas', '/estadisticas'],
          ['Reseñas', '/resenas'],
        ],
      ],
      [
        'Pagos',
        [
          ['Liquidaciones', '/liquidaciones'],
          ['Cuenta para dispersiones', '/cuenta-dispersiones'],
        ],
      ],
      ['Agencia', [['Perfil de la agencia', '/perfil']]],
    ]);
  });

  it('todas las secciones tienen ícono y ninguna trae contador de arranque (las reseñas sin responder llegan después)', () => {
    expect(SECTIONS).toHaveLength(8);
    expect(SECTIONS.every((s) => s.icon.length > 0)).toBe(true);
    expect(SECTIONS.every((s) => s.count === undefined)).toBe(true);
  });
});

describe('TABS', () => {
  it('la barra del celular lleva Resumen, Planes, Ventas y «Pagos», que va a las liquidaciones', () => {
    expect(TABS.map((t) => [t.label, t.path])).toEqual([
      ['Resumen', '/dashboard'],
      ['Planes', '/planes'],
      ['Ventas', '/ventas'],
      ['Pagos', '/liquidaciones'],
    ]);
  });

  it('cada pestaña usa el ícono de su sección del riel', () => {
    for (const tab of TABS) expect(tab.icon).toBe(SECTIONS.find((s) => s.path === tab.path)!.icon);
  });
});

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

  it('currentSection devuelve la sección de la ruta, o null fuera del menú', () => {
    expect(currentSection('/planes/editar/p1')?.label).toBe('Planes');
    expect(currentSection('/cuenta-dispersiones')?.label).toBe('Cuenta para dispersiones');
    expect(currentSection('/resenas')?.label).toBe('Reseñas');
    expect(currentSection('/perfil')?.label).toBe('Perfil de la agencia');
    expect(currentSection('/onboarding')).toBeNull();
    expect(currentSection('/')).toBeNull();
  });
});
