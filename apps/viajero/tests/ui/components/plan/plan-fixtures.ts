import { StyleSheet } from 'react-native';

import { Agency, ExperienceCategory, Plan, PlanDate, PlanStatus, VerificationStatus } from '@/core';

/** Estilo aplanado de un elemento (como lo ve la vista nativa). */
export const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

export const NBSP = ' ';

export const verifiedAgency = new Agency({
  id: 'ag-1',
  name: 'Guatapé Destinos SAS',
  rntNumber: '71932',
  commercialRegistration: '21-654321-02',
  verificationStatus: VerificationStatus.verified,
  rntValidUntil: new Date(2099, 0, 1),
});

export function planDate(id: string, date: Date, availableSpots: number) {
  return new PlanDate({ id, planId: 'plan-1', date, totalSpots: 30, availableSpots });
}

/**
 * El «Fin de semana en Guatapé» de `FinalExplorar` con salidas en 2037 (el 29 de noviembre es
 * domingo, como en el mockup): una que ya salió y una agotada antes de la próxima reservable.
 */
export const sunday = planDate('d-sun', new Date(2037, 10, 29), 22);
export const wednesday = planDate('d-wed', new Date(2037, 11, 2), 23);

export function cardPlan(overrides: Partial<ConstructorParameters<typeof Plan>[0]> = {}) {
  return new Plan({
    id: 'plan-1',
    agencyId: 'ag-1',
    title: 'Fin de semana en Guatapé — 2 días',
    destination: 'Guatapé',
    category: ExperienceCategory.relax,
    priceCop: 475000,
    status: PlanStatus.published,
    durationText: '2 días / 1 noche',
    durationHours: 36,
    averageRating: 4.5,
    reviewsCount: 6,
    photos: ['https://fotos.test/penol.jpg'],
    agency: verifiedAgency,
    dates: [
      planDate('d-past', new Date(2020, 2, 1), 30),
      planDate('d-sold-out', new Date(2037, 10, 22), 0),
      sunday,
      wednesday,
    ],
    ...overrides,
  });
}
