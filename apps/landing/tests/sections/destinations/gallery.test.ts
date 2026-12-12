import { describe, expect, it } from 'vitest';
import { ALL, CATEGORIES, PLACES, filterStatus, matchesFilter } from '@/sections/destinations/gallery';

describe('galería de destinos', () => {
  it('trae doce lugares con fotos distintas', () => {
    expect(PLACES).toHaveLength(12);
    expect(new Set(PLACES.map(({ photo }) => photo)).size).toBe(12);
  });

  it('usa las seis categorías de la app, en su orden', () => {
    expect(CATEGORIES.map(({ label }) => label)).toEqual(['Aventura', 'Naturaleza', 'Cultura', 'Gastronomía', 'Relax', 'Urbano']);
  });

  it('ninguna categoría se queda sin lugares', () => {
    for (const { id } of CATEGORIES) expect(PLACES.some((place) => matchesFilter(place.category, id))).toBe(true);
  });
});

describe('matchesFilter', () => {
  it('«Todos» incluye cualquier categoría', () => {
    for (const { id } of CATEGORIES) expect(matchesFilter(id, ALL)).toBe(true);
  });

  it('con una categoría elegida solo entra esa', () => {
    expect(matchesFilter('nature', 'nature')).toBe(true);
    expect(matchesFilter('urban', 'nature')).toBe(false);
  });
});

describe('filterStatus', () => {
  it('cuenta los lugares para quien usa lector de pantalla', () => {
    expect(filterStatus(12, 'Todos')).toBe('12 lugares en Todos');
    expect(filterStatus(1, 'Relax')).toBe('1 lugar en Relax');
  });
});
