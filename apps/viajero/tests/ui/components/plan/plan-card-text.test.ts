import { ExperienceCategory, Plan, PlanDate, PlanStatus } from '@/core';
import {
  cardPrice,
  departureSpotsLabel,
  durationAndPlace,
  placeAndDuration,
  planAccessibilityLabel,
  ratingLabel,
  spotsLabel,
} from '@/ui/components/plan/plan-card-text';

const NBSP = ' ';

function plan(overrides: Partial<ConstructorParameters<typeof Plan>[0]> = {}) {
  return new Plan({
    id: 'p1',
    agencyId: 'a1',
    title: 'Fin de semana en Guatapé — 2 días',
    destination: 'Guatapé',
    category: ExperienceCategory.relax,
    priceCop: 475000,
    status: PlanStatus.published,
    durationText: '2 días / 1 noche',
    ...overrides,
  });
}

/** Textos de las tarjetas de `FinalExplorar`, `FinalPlanesAgencia` y `FinalAgencia`. */
describe('textos de las tarjetas de plan', () => {
  it('precio «$ 475.000» con el «$» pegado a la cifra (espacio que no parte)', () => {
    expect(cardPrice(475000)).toBe(`$${NBSP}475.000`);
    expect(cardPrice(95000)).toBe(`$${NBSP}95.000`);
  });

  it('puntaje «4.5 (6)» con un decimal; sin reseñas no hay puntaje (la tarjeta dice «Nueva»)', () => {
    expect(ratingLabel(plan({ averageRating: 4.5, reviewsCount: 6 }))).toBe('4.5 (6)');
    expect(ratingLabel(plan({ averageRating: 5, reviewsCount: 5 }))).toBe('5.0 (5)');
    expect(ratingLabel(plan({ averageRating: 4.333, reviewsCount: 3 }))).toBe('4.3 (3)');
    expect(ratingLabel(plan({ reviewsCount: 0 }))).toBeNull();
  });

  it('cupos: «22 cupos» y en singular «1 cupo»', () => {
    expect(spotsLabel(22)).toBe('22 cupos');
    expect(spotsLabel(1)).toBe('1 cupo');
  });

  it('próxima salida de la lista: «dom, 29 nov: 22 cupos»', () => {
    const date = new PlanDate({ id: 'd1', planId: 'p1', date: new Date(2037, 10, 29), totalSpots: 30, availableSpots: 22 });
    expect(departureSpotsLabel(date)).toBe('dom, 29 nov: 22 cupos');
  });

  it('carriles y tarjeta ancha: «{destino}, {duración en minúscula}»', () => {
    expect(placeAndDuration(plan())).toBe('Guatapé, 2 días / 1 noche');
    expect(placeAndDuration(plan({ destination: 'Medellín', durationText: 'Medio día' }))).toBe('Medellín, medio día');
  });

  it('tarjeta compacta («En pocas horas»): «{duración}, {destino}», la duración primero y tal cual', () => {
    expect(durationAndPlace(plan({ destination: 'Guatapé', durationText: 'Medio día' }))).toBe('Medio día, Guatapé');
    expect(durationAndPlace(plan({ destination: 'Medellín', durationText: '3 horas' }))).toBe('3 horas, Medellín');
  });
});

/**
 * El lector de pantalla lee la tarjeta entera como un botón y su nombre tapa los textos de adentro
 * (T21): el nombre resume lo que muestra, como el de las tarjetas de agencia.
 */
describe('planAccessibilityLabel (nombre accesible de las tarjetas)', () => {
  it('título, lugar y duración, puntaje con reseñas y precio por persona', () => {
    expect(planAccessibilityLabel(plan({ averageRating: 4.5, reviewsCount: 6 }))).toBe(
      'Fin de semana en Guatapé — 2 días, Guatapé, 2 días / 1 noche, puntaje 4.5 con 6 reseñas, $ 475.000 por persona',
    );
  });

  it('con la insignia «Verificada RNT» la nombra tras el título; con la de cupos, la suma al final', () => {
    expect(
      planAccessibilityLabel(plan({ averageRating: 4.5, reviewsCount: 6 }), { rntBadge: true, spots: 'dom, 29 nov: 22 cupos' }),
    ).toBe(
      'Fin de semana en Guatapé — 2 días, verificada RNT, Guatapé, 2 días / 1 noche, puntaje 4.5 con 6 reseñas, $ 475.000 por persona, dom, 29 nov: 22 cupos',
    );
  });

  it('sin reseñas dice que es nueva y que todavía no tiene (no un 0.0); con una, en singular', () => {
    expect(planAccessibilityLabel(plan({ reviewsCount: 0 }))).toBe(
      'Fin de semana en Guatapé — 2 días, Guatapé, 2 días / 1 noche, nueva, sin reseñas todavía, $ 475.000 por persona',
    );
    expect(planAccessibilityLabel(plan({ averageRating: 5, reviewsCount: 1, priceCop: 95000 }))).toBe(
      'Fin de semana en Guatapé — 2 días, Guatapé, 2 días / 1 noche, puntaje 5.0 con 1 reseña, $ 95.000 por persona',
    );
  });
});
