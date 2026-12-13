import { ExperienceCategory, LANDING_URL, Plan, PlanStatus } from '@/core';
import { planShareMessage } from '@/features/plan/model/share-text';

/** «Compartir plan»: el texto que recibe la otra persona, que quizá no tiene la app. */

const plan = (over: Partial<ConstructorParameters<typeof Plan>[0]> = {}) =>
  new Plan({
    id: 'plan-1',
    agencyId: 'ag-1',
    title: 'Fin de semana en Guatapé — 2 días',
    destination: 'Guatapé',
    category: ExperienceCategory.relax,
    priceCop: 178000,
    status: PlanStatus.published,
    ...over,
  });

test('dice el plan, el lugar, el precio por persona y de dónde descargar la app', () => {
  expect(planShareMessage(plan())).toBe(
    'Mira este plan en Diverso: Fin de semana en Guatapé — 2 días, en Guatapé. $ 178.000 por persona. ' +
      'Descarga la app: https://diverso-landing.vercel.app',
  );
});

test('los miles del precio van como en el resto de la app', () => {
  expect(planShareMessage(plan({ priceCop: 12500000 }))).toContain('. $ 12.500.000 por persona. ');
});

test('termina en la dirección, sin un punto pegado que dañe el enlace', () => {
  expect(planShareMessage(plan()).endsWith(` ${LANDING_URL}`)).toBe(true);
});
