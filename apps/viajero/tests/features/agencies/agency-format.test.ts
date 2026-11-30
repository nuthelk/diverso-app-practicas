import { AgencySort, AgencySummary } from '@/core';
import {
  AGENCY_SORT_OPTIONS,
  agencyAccessibilityLabel,
  agencyCountLabel,
  agencyRatingLabel,
  noAgencyMatchesMessage,
  verifiedCountLabel,
} from '@/features/agencies/agency-format';

/**
 * Textos de la lista y la página de agencias (`FinalAgencias`, `FinalAgencia`): el contador de la
 * cabecera, el puntaje «4.7 (17)», las opciones del segmentado y el nombre accesible de la tarjeta.
 */

const cafe = new AgencySummary({ id: 'ag-cafe', name: 'Café y Montaña Tours', city: 'Fredonia', planCount: 3, rating: 4.7, reviewsTotal: 17 });
const eco = new AgencySummary({ id: 'ag-eco', name: 'EcoAndes Viajes', city: '', planCount: 1 });

describe('verifiedCountLabel', () => {
  test('«11 verificadas» y en singular «1 verificada»', () => {
    expect(verifiedCountLabel(11)).toBe('11 verificadas');
    expect(verifiedCountLabel(1)).toBe('1 verificada');
    expect(verifiedCountLabel(0)).toBe('0 verificadas');
  });
});

describe('agencyCountLabel (L28)', () => {
  test('sin buscar, el total: «11 verificadas» (todas las públicas lo están)', () => {
    expect(agencyCountLabel({ shown: 11, total: 11, searching: false })).toBe('11 verificadas');
  });

  test('buscando, cuántas coinciden DE las verificadas: «3 de 11 verificadas» (no «3 verificadas»)', () => {
    expect(agencyCountLabel({ shown: 3, total: 11, searching: true })).toBe('3 de 11 verificadas');
    expect(agencyCountLabel({ shown: 0, total: 11, searching: true })).toBe('0 de 11 verificadas');
    expect(agencyCountLabel({ shown: 1, total: 1, searching: true })).toBe('1 de 1 verificada');
  });
});

describe('noAgencyMatchesMessage (L28)', () => {
  test('repite lo buscado (sin los espacios de los bordes) y propone otra búsqueda, en tuteo', () => {
    expect(noAgencyMatchesMessage('  xyz ')).toBe('No encontramos agencias con «xyz». Prueba con otro nombre o municipio.');
  });
});

describe('agencyRatingLabel', () => {
  test('puntaje con un decimal y la cantidad de reseñas entre paréntesis', () => {
    expect(agencyRatingLabel(cafe)).toBe('4.7 (17)');
    expect(agencyRatingLabel(new AgencySummary({ id: 'a', name: 'A', city: '', rating: 5, reviewsTotal: 3 }))).toBe('5.0 (3)');
  });

  test('sin reseñas no hay puntaje (la tarjeta dice «Nueva», nunca 0.0)', () => {
    expect(agencyRatingLabel(eco)).toBeNull();
  });
});

describe('AGENCY_SORT_OPTIONS', () => {
  test('Puntaje, Más planes y Nombre, en ese orden y con los valores de `AgencySort`', () => {
    expect(AGENCY_SORT_OPTIONS).toEqual([
      { value: AgencySort.score, label: 'Puntaje' },
      { value: AgencySort.mostPlans, label: 'Más planes' },
      { value: AgencySort.name, label: 'Nombre' },
    ]);
  });
});

describe('agencyAccessibilityLabel', () => {
  test('nombre, sello, puntaje con reseñas, ciudad y planes en una sola frase', () => {
    expect(agencyAccessibilityLabel(cafe)).toBe('Café y Montaña Tours, verificada RNT, puntaje 4.7 con 17 reseñas, Fredonia, 3 planes');
  });

  test('sin reseñas dice «nueva», una reseña va en singular y sin ciudad no deja una coma de más', () => {
    expect(agencyAccessibilityLabel(eco)).toBe('EcoAndes Viajes, verificada RNT, nueva, 1 plan');
    const one = new AgencySummary({ id: 'a', name: 'Arví', city: 'Medellín', planCount: 2, rating: 4, reviewsTotal: 1 });
    expect(agencyAccessibilityLabel(one)).toBe('Arví, verificada RNT, puntaje 4.0 con 1 reseña, Medellín, 2 planes');
  });
});
