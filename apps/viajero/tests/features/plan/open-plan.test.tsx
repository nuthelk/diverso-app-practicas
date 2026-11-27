import { fireEvent, renderHook, screen } from '@testing-library/react-native';
import { createRef, type ComponentRef } from 'react';
import { Platform, type View } from 'react-native';

import { openPlan, useOpenPlan, type PlanPhotoRef } from '@/features/plan/open-plan';
import { forgetOrigin, rememberOrigin, takeOrigin, type PlanOrigin } from '@/features/plan/plan-transition';
import { AppRoutes } from '@/router';
import { PlanCompactCard } from '@/ui/components/plan';

import { fakeRouter, resetFakeRouter } from '../../support/fake-expo-router';
import { cardPlan } from '../../ui/components/plan/plan-fixtures';
import { renderWithTheme } from '../../ui/support/render-with-theme';

jest.mock('expo-router', () => require('../../support/fake-expo-router'));

beforeEach(resetFakeRouter);
afterEach(() => {
  forgetOrigin();
  jest.restoreAllMocks();
});

const PHOTO = 'https://fotos.test/penol.jpg';

/** Una foto montada que `measureInWindow` mide en el acto (como Fabric) en (16, 300), 220 × 260. */
function measuredPhoto(): { ref: PlanPhotoRef; measureInWindow: jest.Mock } {
  const measureInWindow = jest.fn((cb: (x: number, y: number, w: number, h: number) => void) => cb(16, 300, 220, 260));
  return { ref: { current: { measureInWindow } as unknown as ComponentRef<typeof View> }, measureInWindow };
}

/** Lo que había en el almacén cuando se navegó (la ficha lo toma al montarse, después del push). */
function originAtPush(planId: string): () => PlanOrigin | null | undefined {
  let seen: PlanOrigin | null | undefined;
  fakeRouter.push.mockImplementation(() => {
    seen = takeOrigin(planId);
  });
  return () => seen;
}

/**
 * Único punto de entrada para abrir la ficha de un plan desde una tarjeta: navega con push y, donde
 * hay *container transform* (Android y web), antes mide la foto de la tarjeta y deja el origen.
 */
describe('openPlan', () => {
  it('navega a la ficha del plan (`AppRoutes.plan`) con push: atrás vuelve a la lista', () => {
    openPlan(fakeRouter, 'plan-7', createRef<ComponentRef<typeof View>>());
    expect(fakeRouter.push).toHaveBeenCalledTimes(1);
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-7'));
  });

  it('sin foto (comparador, reservas) también navega', () => {
    openPlan(fakeRouter, 'plan-8');
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-8'));
  });

  it('useOpenPlan usa el router de la pantalla', async () => {
    const { result } = await renderHook(() => useOpenPlan());
    result.current('plan-9', createRef<ComponentRef<typeof View>>());
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-9'));
  });

  it('tocar una tarjeta abre su ficha', async () => {
    await renderWithTheme(<PlanCompactCard plan={cardPlan()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir Fin de semana en Guatapé — 2 días' }));
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-1'));
  });

  describe('con container transform (Android)', () => {
    beforeEach(() => {
      jest.replaceProperty(Platform, 'OS', 'android');
    });

    it('mide la foto ANTES de navegar y deja el origen para la ficha de ese plan', () => {
      const { ref, measureInWindow } = measuredPhoto();
      const atPush = originAtPush('plan-1');
      openPlan(fakeRouter, 'plan-1', ref, PHOTO);
      expect(measureInWindow).toHaveBeenCalledTimes(1);
      expect(atPush()).toEqual({ planId: 'plan-1', rect: { x: 16, y: 300, width: 220, height: 260 }, photoUri: PHOTO, photo: ref });
    });

    it('useOpenPlan pasa la foto y su imagen', async () => {
      const { ref } = measuredPhoto();
      const atPush = originAtPush('plan-2');
      const { result } = await renderHook(() => useOpenPlan());
      result.current('plan-2', ref, PHOTO);
      expect(atPush()).toMatchObject({ planId: 'plan-2', photoUri: PHOTO });
    });

    it('sin foto, o con la foto ya desmontada, navega sin origen (y olvida uno viejo)', () => {
      rememberOrigin({ planId: 'plan-1', rect: { x: 0, y: 0, width: 10, height: 10 }, photoUri: null, photo: null });
      const atPush = originAtPush('plan-1');
      openPlan(fakeRouter, 'plan-1');
      expect(atPush()).toBeNull();

      openPlan(fakeRouter, 'plan-1', createRef<ComponentRef<typeof View>>(), PHOTO);
      expect(atPush()).toBeNull();
      expect(fakeRouter.push).toHaveBeenCalledTimes(2);
    });

    it('si la medida no responde en el acto, navega igual y sin origen', () => {
      const ref = { current: { measureInWindow: jest.fn() } as unknown as ComponentRef<typeof View> };
      const atPush = originAtPush('plan-1');
      openPlan(fakeRouter, 'plan-1', ref, PHOTO);
      expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-1'));
      expect(atPush()).toBeNull();
    });
  });

  it('en iOS (plan B) no mide ni deja origen', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { ref, measureInWindow } = measuredPhoto();
    const atPush = originAtPush('plan-1');
    openPlan(fakeRouter, 'plan-1', ref, PHOTO);
    expect(measureInWindow).not.toHaveBeenCalled();
    expect(atPush()).toBeNull();
    expect(fakeRouter.push).toHaveBeenCalledWith(AppRoutes.plan('plan-1'));
  });
});
