import { describe, expect, it } from 'vitest';
import { NAV_GROUPS, SECTIONS, TABS } from '@/features/agencies/model/navigation';
import { currentSection } from '@/shared/ui/rail/navigation';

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

describe('currentSection con las secciones de la agencia', () => {
  it('devuelve la sección de la ruta, también en las que cuelgan de ella, o null fuera del menú', () => {
    expect(currentSection(SECTIONS, '/planes/editar/p1')?.label).toBe('Planes');
    expect(currentSection(SECTIONS, '/liquidaciones/liq-1')?.label).toBe('Liquidaciones');
    expect(currentSection(SECTIONS, '/cuenta-dispersiones')?.label).toBe('Cuenta para dispersiones');
    expect(currentSection(SECTIONS, '/resenas')?.label).toBe('Reseñas');
    expect(currentSection(SECTIONS, '/perfil')?.label).toBe('Perfil de la agencia');
    expect(currentSection(SECTIONS, '/onboarding')).toBeNull();
    expect(currentSection(SECTIONS, '/')).toBeNull();
  });
});
