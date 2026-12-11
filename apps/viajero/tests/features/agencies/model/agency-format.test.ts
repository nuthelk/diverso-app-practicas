import { AgencySort, AgencySummary } from '@/core';
import {
  AGENCY_SORT_OPTIONS,
  agencyAccessibilityLabel,
  agencyCountLabel,
  agencyRatingLabel,
  noAgencyMatchesMessage,
  reviewCountText,
  reviewFilterAccessibilityLabel,
  reviewsPerStarLabel,
  seeAllReviewsLabel,
  verifiedCountLabel,
  verifiedReviewsText,
} from '@/features/agencies/model/agency-format';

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

describe('textos de las reseñas de la agencia', () => {
  test('reviewCountText: «1 reseña» / «20 reseñas»', () => {
    expect(reviewCountText(1)).toBe('1 reseña');
    expect(reviewCountText(0)).toBe('0 reseñas');
    expect(reviewCountText(20)).toBe('20 reseñas');
  });

  test('verifiedReviewsText: «1 reseña verificada» / «25 reseñas verificadas»', () => {
    expect(verifiedReviewsText(1)).toBe('1 reseña verificada');
    expect(verifiedReviewsText(25)).toBe('25 reseñas verificadas');
  });

  test('reviewsPerStarLabel (nombre de cada barra): «13 reseñas de 5 estrellas», «1 reseña de 1 estrella»', () => {
    expect(reviewsPerStarLabel(13, 5)).toBe('13 reseñas de 5 estrellas');
    expect(reviewsPerStarLabel(1, 3)).toBe('1 reseña de 3 estrellas');
    expect(reviewsPerStarLabel(2, 1)).toBe('2 reseñas de 1 estrella');
    expect(reviewsPerStarLabel(1, 1)).toBe('1 reseña de 1 estrella');
    expect(reviewsPerStarLabel(0, 2)).toBe('0 reseñas de 2 estrellas');
  });

  test('seeAllReviewsLabel: «Ver las 20 reseñas»; con una sola, «Ver la reseña»', () => {
    expect(seeAllReviewsLabel(20)).toBe('Ver las 20 reseñas');
    expect(seeAllReviewsLabel(2)).toBe('Ver las 2 reseñas');
    expect(seeAllReviewsLabel(1)).toBe('Ver la reseña');
  });

  test('reviewFilterAccessibilityLabel: el filtro y cuántas tiene', () => {
    expect(reviewFilterAccessibilityLabel({ planId: null, title: 'Todas', count: 25 })).toBe('Todas, 25 reseñas');
    expect(reviewFilterAccessibilityLabel({ planId: 'p-2', title: 'Malecón y lancha', count: 1 })).toBe('Malecón y lancha, 1 reseña');
  });
});
