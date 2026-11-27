import { renderHook } from '@testing-library/react-native';
import { createRef } from 'react';
import type { View } from 'react-native';

import { openPlan, useOpenPlan } from '@/features/plan/open-plan';
import { AppRoutes } from '@/router';

import { fakeRouter, resetFakeRouter } from '../../support/fake-expo-router';

jest.mock('expo-router', () => require('../../support/fake-expo-router'));

beforeEach(resetFakeRouter);

/**
 * Único punto de entrada para abrir la ficha de un plan desde una tarjeta. En T5 solo navega; T10
 * le suma el origen del *container transform* (mide la foto con `measureInWindow`) sin que las
 * tarjetas cambien.
 */
describe('openPlan', () => {
  it('navega a la ficha del plan (`AppRoutes.plan`) con push: atrás vuelve a la lista', () => {
    openPlan(fakeRouter, 'plan-7', createRef<View>());
    expect(fakeRouter.push).toHaveBeenCalledTimes(1);
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-7'));
  });

  it('sin foto (comparador, reservas) también navega', () => {
    openPlan(fakeRouter, 'plan-8');
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-8'));
  });

  it('useOpenPlan usa el router de la pantalla', async () => {
    const { result } = await renderHook(() => useOpenPlan());
    result.current('plan-9', createRef<View>());
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-9'));
  });
});
