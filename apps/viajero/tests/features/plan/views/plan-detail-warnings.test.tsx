import { screen } from '@testing-library/react-native';

import { localDate, PlanDate, utcDate } from '@/core';
import { PlanDetailView } from '@/features/plan/views/PlanDetailView';

import { FakeCatalogRepository, FakeReviews, testPlan } from '../../../support/fake-catalog-repository';
import { resetFakeRouter } from '../../../support/fake-expo-router';
import { renderScreen } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * La ficha no deja avisos de Reanimated en la consola. En nativo, pasarle dependencias a un hook de
 * Reanimated (`useAnimatedScrollHandler(…, [deps])`) avisa «Dependencies should only be used on the
 * web and are always ignored on native»: el worklet se queda con los valores del primer render. Va
 * en su propio archivo porque Reanimated avisa una sola vez por registro de módulos (`warnOnce`).
 */

beforeEach(() => {
  jest.useFakeTimers({ now: utcDate(2026, 11, 26, 17) });
  resetFakeRouter();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('montar la ficha no avisa por dependencias de Reanimated', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const dates = [new PlanDate({ id: 'd1', planId: 'plan-1', date: localDate(2026, 11, 29), totalSpots: 30, availableSpots: 22 })];

  await renderScreen(<PlanDetailView planId="plan-1" />, {
    dependencies: testDependencies({
      catalog: new FakeCatalogRepository({ details: { 'plan-1': testPlan({ dates }) } }),
      reviews: new FakeReviews() as never,
    }),
  });

  expect(screen.getByTestId('plan-detail-scroll')).toBeOnTheScreen();
  const messages = warn.mock.calls.map((args) => args.map(String).join(' '));
  expect(messages.filter((m) => m.includes('Dependencies should only be used on the web'))).toEqual([]);
});
