import { ExperienceCategory, Plan, PlanDate, PlanStatus } from '@/core';
import {
  cardPrice,
  departureSpotsLabel,
  durationAndPlace,
  placeAndDuration,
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
