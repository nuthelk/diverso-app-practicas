import { fireEvent, renderHook, screen } from '@testing-library/react-native';
import { createRef, type ComponentRef } from 'react';
import { Platform, type View } from 'react-native';

import type { Plan } from '@/core';
import { openPlan, useOpenPlan, type PlanPhotoRef } from '@/features/plan/navigation/open-plan';
import { forgetPlanPreview, rememberPlanPreview, takePlanPreview } from '@/features/plan/model/plan-preview';
import { forgetOrigin, rememberOrigin, takeOrigin, type PlanOrigin } from '@/features/plan/navigation/plan-transition';
import { AppRoutes } from '@/router';
import { PlanCompactCard } from '@/ui/components/plan';

import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { cardPlan } from '../../../ui/components/plan/plan-fixtures';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

beforeEach(resetFakeRouter);
afterEach(() => {
  forgetOrigin();
  forgetPlanPreview();
  jest.restoreAllMocks();
});

/** Una foto montada que `measureInWindow` mide en el acto (como Fabric) en (16, 300), 220 × 260. */
function measuredPhoto(): { ref: PlanPhotoRef; measureInWindow: jest.Mock } {
  const measureInWindow = jest.fn((cb: (x: number, y: number, w: number, h: number) => void) => cb(16, 300, 220, 260));
  return { ref: { current: { measureInWindow } as unknown as ComponentRef<typeof View> }, measureInWindow };
}

/** Lo que había en los almacenes cuando se navegó (la ficha lo toma al montarse, después del push). */
function storesAtPush(planId: string): () => { origin: PlanOrigin | null; preview: Plan | null } | undefined {
  let seen: { origin: PlanOrigin | null; preview: Plan | null } | undefined;
  fakeRouter.push.mockImplementation(() => {
    seen = { origin: takeOrigin(planId), preview: takePlanPreview(planId) };
  });
  return () => seen;
}

/**
 * Único punto de entrada para abrir la ficha de un plan: navega con push; desde una tarjeta deja el
 * plan que ya tiene (la ficha lo pinta de una, L28) y, donde hay *container transform* (Android y
 * web), antes mide la foto de la tarjeta y deja el origen.
 */
describe('openPlan', () => {
  it('navega a la ficha del plan (`AppRoutes.plan`) con push: atrás vuelve a la lista', () => {
    openPlan(fakeRouter, cardPlan({ id: 'plan-7' }), createRef<ComponentRef<typeof View>>());
    expect(fakeRouter.push).toHaveBeenCalledTimes(1);
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-7'));
  });

  it('solo con el id (reservas) también navega', () => {
    openPlan(fakeRouter, 'plan-8');
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-8'));
  });

  it('useOpenPlan usa el router de la pantalla', async () => {
    const { result } = await renderHook(() => useOpenPlan());
    result.current(cardPlan({ id: 'plan-9' }), createRef<ComponentRef<typeof View>>());
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-9'));
  });

  it('tocar una tarjeta abre su ficha', async () => {
    await renderWithTheme(<PlanCompactCard plan={cardPlan()} />);
    await fireEvent.press(screen.getByRole('button', { name: /^Fin de semana en Guatapé — 2 días, / }));
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-1'));
  });

  describe('el plan de la tarjeta viaja a la ficha (L28)', () => {
    it('con el plan, lo deja ANTES de navegar para la ficha de ese id (en todas las plataformas)', () => {
      const plan = cardPlan();
      const atPush = storesAtPush('plan-1');
      openPlan(fakeRouter, plan);
      expect(atPush()?.preview).toBe(plan);
    });

    it('solo con el id no hay plan adelantado, y se olvida uno viejo', () => {
      rememberPlanPreview(cardPlan());
      const atPush = storesAtPush('plan-1');
      openPlan(fakeRouter, 'plan-1');
      expect(atPush()?.preview).toBeNull();
    });

    it('se lee una sola vez y solo para el mismo plan', () => {
      const plan = cardPlan();
      rememberPlanPreview(plan);
      expect(takePlanPreview('plan-2')).toBeNull();
      // El de otro id lo descartó: un plan viejo nunca se pinta en otra ficha.
      expect(takePlanPreview('plan-1')).toBeNull();

      rememberPlanPreview(plan);
      expect(takePlanPreview('plan-1')).toBe(plan);
      expect(takePlanPreview('plan-1')).toBeNull();
    });
  });

  describe('con container transform (Android)', () => {
    beforeEach(() => {
      jest.replaceProperty(Platform, 'OS', 'android');
    });

    it('mide la foto ANTES de navegar y deja el origen para la ficha de ese plan', () => {
      const { ref, measureInWindow } = measuredPhoto();
      const atPush = storesAtPush('plan-1');
      openPlan(fakeRouter, cardPlan(), ref);
      expect(measureInWindow).toHaveBeenCalledTimes(1);
      expect(atPush()?.origin).toEqual({ planId: 'plan-1', rect: { x: 16, y: 300, width: 220, height: 260 }, photo: ref });
    });

    it('useOpenPlan pasa el plan y la foto', async () => {
      const { ref } = measuredPhoto();
      const plan = cardPlan({ id: 'plan-2' });
      const atPush = storesAtPush('plan-2');
      const { result } = await renderHook(() => useOpenPlan());
      result.current(plan, ref);
      expect(atPush()).toMatchObject({ origin: { planId: 'plan-2' }, preview: plan });
    });

    it('sin foto, o con la foto ya desmontada, navega sin origen (y olvida uno viejo)', () => {
      rememberOrigin({ planId: 'plan-1', rect: { x: 0, y: 0, width: 10, height: 10 }, photo: null });
      const atPush = storesAtPush('plan-1');
      openPlan(fakeRouter, 'plan-1');
      expect(atPush()?.origin).toBeNull();

      openPlan(fakeRouter, cardPlan(), createRef<ComponentRef<typeof View>>());
      expect(atPush()?.origin).toBeNull();
      expect(fakeRouter.push).toHaveBeenCalledTimes(2);
    });

    it('si la medida no responde en el acto, navega igual y sin origen', () => {
      const ref = { current: { measureInWindow: jest.fn() } as unknown as ComponentRef<typeof View> };
      const atPush = storesAtPush('plan-1');
      openPlan(fakeRouter, cardPlan(), ref);
      expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-1'));
      expect(atPush()?.origin).toBeNull();
    });
  });

  it('en iOS (plan B) no mide ni deja origen, pero sí el plan', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { ref, measureInWindow } = measuredPhoto();
    const plan = cardPlan();
    const atPush = storesAtPush('plan-1');
    openPlan(fakeRouter, plan, ref);
    expect(measureInWindow).not.toHaveBeenCalled();
    expect(atPush()).toEqual({ origin: null, preview: plan });
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-1'));
  });
});
