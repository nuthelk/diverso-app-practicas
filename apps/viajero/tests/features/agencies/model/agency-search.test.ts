import { AgencySummary } from '@/core';
import { filterAgencies, matchesAgencyQuery } from '@/features/agencies/model/agency-search';

/**
 * Buscador de la pestaña «Agencias» (L28): filtra en el cliente (la lista ya está entera y es corta)
 * por nombre y municipio, sin tildes ni mayúsculas con `normalizeSearch` (la misma normalización que
 * el buscador de Explorar y la columna `plans.busqueda` de 0011). Cada palabra tiene que estar en el
 * nombre o en el municipio.
 */

const cafe = new AgencySummary({ id: 'ag-cafe', name: 'Café y Montaña Tours', city: 'Jardín' });
const jerico = new AgencySummary({ id: 'ag-jerico', name: 'Rutas del Suroeste', city: 'Jericó' });
const rutas = new AgencySummary({ id: 'ag-rutas', name: 'Rutas de Antioquia Cultural', city: 'Medellín' });
const eco = new AgencySummary({ id: 'ag-eco', name: 'EcoAndes Viajes', city: '' });
const ALL = [cafe, jerico, rutas, eco];

const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id);

describe('matchesAgencyQuery', () => {
  test('«jerico» encuentra la de «Jericó» (municipio, sin tilde)', () => {
    expect(matchesAgencyQuery(jerico, 'jerico')).toBe(true);
    expect(matchesAgencyQuery(cafe, 'jerico')).toBe(false);
  });

  test('por nombre, sin tildes ni mayúsculas: «CAFE» y «montana» encuentran «Café y Montaña Tours»', () => {
    expect(matchesAgencyQuery(cafe, 'CAFE')).toBe(true);
    expect(matchesAgencyQuery(cafe, 'montana')).toBe(true);
    expect(matchesAgencyQuery(cafe, 'Montaña')).toBe(true);
  });

  test('basta un pedazo de una palabra («medel», «andes»)', () => {
    expect(matchesAgencyQuery(rutas, 'medel')).toBe(true);
    expect(matchesAgencyQuery(eco, 'andes')).toBe(true);
  });

  test('cada palabra en el nombre o en el municipio: «tours jardin» sí, «tours jerico» no', () => {
    expect(matchesAgencyQuery(cafe, 'tours jardin')).toBe(true);
    expect(matchesAgencyQuery(cafe, '  Jardín   tours ')).toBe(true);
    expect(matchesAgencyQuery(cafe, 'tours jerico')).toBe(false);
  });

  test('vacío, solo espacios o solo comodines (`%`, `_`, `*`) no filtran, como en Explorar', () => {
    for (const query of ['', '   ', '%', '_ *']) {
      expect([query, matchesAgencyQuery(eco, query)]).toEqual([query, true]);
    }
  });
});

describe('filterAgencies', () => {
  test('deja las que coinciden en el MISMO orden en que llegan (el orden lo pone el segmentado)', () => {
    expect(ids(filterAgencies(ALL, 'rutas'))).toEqual(['ag-jerico', 'ag-rutas']);
    expect(ids(filterAgencies([rutas, jerico], 'rutas'))).toEqual(['ag-rutas', 'ag-jerico']);
  });

  test('sin texto devuelve todas; sin coincidencias, ninguna', () => {
    expect(ids(filterAgencies(ALL, ''))).toEqual(['ag-cafe', 'ag-jerico', 'ag-rutas', 'ag-eco']);
    expect(filterAgencies(ALL, 'xyz')).toEqual([]);
  });

  test('no toca la lista recibida', () => {
    const list = [...ALL];
    filterAgencies(list, 'cafe');
    expect(ids(list)).toEqual(ids(ALL));
  });
});
