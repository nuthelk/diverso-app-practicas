import { act, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import {
  FAN_LIFT_END,
  fanPose,
  LOGIN_FAN_HEIGHT,
  LoginPhotoFan,
  poseForPhase,
} from '@/features/auth/components/LoginPhotoFan';
import { LOGIN_FAN_PHOTOS } from '@/features/auth/login-photos';
import { LoginPhase } from '@/features/auth/view-models/useLoginViewModel';

import { paintsAbove } from '../../../support/paint-order';
import { advanceTime, animatedTransform, getAnimatedStyle } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * El abanico de fotos del login (`FinalLogin`, «F · Profundidad»): entra en abanico con resorte,
 * se separa mientras carga y al entrar se reúne, sube y se desvanece, y avisa al terminar (la pausa
 * del guard, D-l). Con reduce motion queda quieto.
 */

let setPhase!: (phase: LoginPhase) => void;
let rerender!: () => void;
function Harness({ onGathered }: { onGathered?: () => void }) {
  const [phase, set] = useState<LoginPhase>(LoginPhase.form);
  const [, setTick] = useState(0);
  setPhase = set;
  rerender = () => setTick((n) => n + 1);
  // Un `onGathered` nuevo en cada render, como el de la vista.
  return <LoginPhotoFan phase={phase} onGathered={() => onGathered?.()} liftOriginY={366} />;
}

async function renderFan(onGathered?: () => void) {
  await renderWithTheme(<Harness onGathered={onGathered} />);
}

const photo = (side: 'left' | 'center' | 'right') => screen.getByTestId(`login-fan-${side}`, { includeHiddenElements: true });
const fan = () => screen.getByTestId('login-fan', { includeHiddenElements: true });
const rotation = (side: 'left' | 'right') => animatedTransform(photo(side), 'rotate') as unknown as string;
const shift = (side: 'left' | 'right', axis: 'translateX' | 'translateY') => animatedTransform(photo(side), axis)!;

async function changePhase(phase: LoginPhase) {
  await act(async () => setPhase(phase));
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('poses (puras)', () => {
  test('abanico −9° / 9°, separadas ±12° corridas 6 px y reunidas detrás de la del centro', () => {
    expect(fanPose('left', 'fanned')).toEqual({ translateX: 0, translateY: 0, rotate: -9 });
    expect(fanPose('right', 'fanned')).toEqual({ translateX: 0, translateY: 0, rotate: 9 });
    expect(fanPose('left', 'gathered')).toEqual({ translateX: 68, translateY: -18, rotate: 0 });
    expect(fanPose('right', 'gathered')).toEqual({ translateX: -68, translateY: -18, rotate: 0 });
    // `rotate(-12deg) translateX(-6px)` del CSS: el corrimiento va sobre el eje ya girado.
    const left = fanPose('left', 'spread');
    expect(left.rotate).toBe(-12);
    expect(left.translateX).toBeCloseTo(-5.87, 2);
    expect(left.translateY).toBeCloseTo(1.25, 2);
    const right = fanPose('right', 'spread');
    expect(right.rotate).toBe(12);
    expect(right.translateX).toBeCloseTo(5.87, 2);
    expect(right.translateY).toBeCloseTo(1.25, 2);
  });

  test('cada fase tiene su pose', () => {
    expect(poseForPhase(LoginPhase.form)).toBe('fanned');
    expect(poseForPhase(LoginPhase.loading)).toBe('spread');
    expect(poseForPhase(LoginPhase.done)).toBe('gathered');
  });
});

describe('fotos', () => {
  test('las 3 fotos de assets/login (una sola lista), 150 × 200 de radio 22, decorativas', async () => {
    await renderFan();
    const sources = (['left', 'center', 'right'] as const).map(
      (side) => screen.getByTestId(`login-fan-${side}-image`, { includeHiddenElements: true }).props.source,
    );
    expect(sources).toEqual([LOGIN_FAN_PHOTOS.left, LOGIN_FAN_PHOTOS.center, LOGIN_FAN_PHOTOS.right]);
    expect(new Set(sources).size).toBe(3);
    for (const side of ['left', 'center', 'right'] as const) {
      const frame = StyleSheet.flatten(photo(side).props.style);
      expect([side, frame.width, frame.height, frame.borderRadius]).toEqual([side, 150, 200, 22]);
      expect(frame.boxShadow).toBeTruthy();
    }
    expect(fan().props.accessibilityElementsHidden).toBe(true);
    expect(fan().props.importantForAccessibility).toBe('no-hide-descendants');
  });

  test('la del centro va encima de las dos y la derecha encima de la izquierda', async () => {
    await renderFan();
    expect(paintsAbove(photo('center'), photo('left'))).toBe(true);
    expect(paintsAbove(photo('center'), photo('right'))).toBe(true);
    expect(paintsAbove(photo('right'), photo('left'))).toBe(true);
  });

  test('el colibrí va dentro del abanico (sube con él) y el bloque mide lo del mockup', async () => {
    await renderFan();
    expect(screen.getAllByTestId('diverso-logo', { includeHiddenElements: true })).toHaveLength(1);
    expect(StyleSheet.flatten(fan().props.style).height).toBe(LOGIN_FAN_HEIGHT);
    expect(LOGIN_FAN_HEIGHT).toBe(46 + 26 + 218);
    // `scale(1.25)` del mockup es desde el centro de la pantalla (`.fl-fan { inset: 0 }`).
    expect(StyleSheet.flatten(fan().props.style).transformOrigin).toEqual(['50%', 366, 0]);
  });
});

describe('fases', () => {
  test('entra en abanico: los lados salen de detrás de la del centro (150 y 230 ms) y la del centro sube', async () => {
    await renderFan();
    expect(shift('left', 'translateX')).toBe(68);
    expect(rotation('left')).toBe('0deg');
    expect(getAnimatedStyle(photo('center')).opacity).toBe(0);

    await advanceTime(200);
    // La izquierda ya arrancó (150 ms); la derecha todavía no (230 ms).
    expect(shift('left', 'translateX')).toBeLessThan(68);
    expect(shift('right', 'translateX')).toBe(-68);

    await advanceTime(1000);
    expect(rotation('left')).toBe('-9deg');
    expect(rotation('right')).toBe('9deg');
    expect(shift('left', 'translateX')).toBe(0);
    expect(shift('right', 'translateY')).toBe(0);
    expect(getAnimatedStyle(photo('center')).opacity).toBe(1);
    expect(animatedTransform(photo('center'), 'scale')).toBe(1);
    expect(animatedTransform(photo('center'), 'translateY')).toBe(0);
  });

  test('el resorte se pasa del ángulo antes de asentarse (curva `fan`)', async () => {
    await renderFan();
    let widest = 0;
    for (let t = 0; t < 1200; t += 16) {
      await advanceTime(16);
      widest = Math.min(widest, parseFloat(rotation('left')));
    }
    expect(widest).toBeLessThan(-9);
  });

  test('«cargando» las separa a ±12° y un error las vuelve al abanico', async () => {
    await renderFan();
    await advanceTime(1200);

    await changePhase(LoginPhase.loading);
    await advanceTime(450);
    expect(rotation('left')).toBe('-12deg');
    expect(rotation('right')).toBe('12deg');
    expect(shift('left', 'translateX')).toBeCloseTo(-5.87, 1);

    await changePhase(LoginPhase.form);
    await advanceTime(450);
    expect(rotation('left')).toBe('-9deg');
    expect(shift('left', 'translateX')).toBe(0);
  });

  test('«listo» las reúne al centro, el abanico sube 60 y crece a 1,25 mientras se apaga, y avisa al terminar', async () => {
    const onGathered = jest.fn();
    await renderFan(onGathered);
    await advanceTime(1200);
    await changePhase(LoginPhase.loading);
    await advanceTime(450);

    await changePhase(LoginPhase.done);
    await advanceTime(450);
    expect(shift('left', 'translateX')).toBe(68);
    expect(shift('right', 'translateX')).toBe(-68);
    expect(rotation('left')).toBe('0deg');
    expect(shift('left', 'translateY')).toBe(-18);
    // A los 450 ms el abanico recién empezó a subir (arranca a los 260) y sigue visible.
    expect(getAnimatedStyle(fan()).opacity).toBeGreaterThan(0.5);
    expect(onGathered).not.toHaveBeenCalled();

    await advanceTime(FAN_LIFT_END - 450 - 20);
    expect(onGathered).not.toHaveBeenCalled();

    await advanceTime(60);
    expect(animatedTransform(fan(), 'translateY')).toBe(-60);
    expect(animatedTransform(fan(), 'scale')).toBe(1.25);
    expect(getAnimatedStyle(fan()).opacity).toBe(0);
    expect(onGathered).toHaveBeenCalledTimes(1);
    expect(FAN_LIFT_END).toBe(260 + 700);
  });
});

test('re-pintar sin cambiar de fase (escribir en el formulario) no reinicia la animación', async () => {
  const onGathered = jest.fn();
  await renderFan(onGathered);
  await advanceTime(1200);
  await changePhase(LoginPhase.done);

  await advanceTime(500);
  await act(async () => rerender());
  await advanceTime(FAN_LIFT_END - 500 + 40);

  expect(onGathered).toHaveBeenCalledTimes(1);
  expect(getAnimatedStyle(fan()).opacity).toBe(0);
});

describe('reduce motion', () => {
  test('el abanico aparece quieto en −9° / 0° / 9° y no se mueve en ninguna fase', async () => {
    enableReduceMotion();
    const onGathered = jest.fn();
    await renderFan(onGathered);
    await settleReduceMotion();
    await advanceTime(16);

    expect(rotation('left')).toBe('-9deg');
    expect(rotation('right')).toBe('9deg');
    expect(shift('left', 'translateX')).toBe(0);
    expect(getAnimatedStyle(photo('center')).opacity).toBe(1);

    await changePhase(LoginPhase.loading);
    await advanceTime(16);
    expect(rotation('left')).toBe('-9deg');

    await changePhase(LoginPhase.done);
    await advanceTime(16);
    expect(rotation('left')).toBe('-9deg');
    expect(getAnimatedStyle(fan()).opacity).toBe(1);
    // La pausa la suelta el view model al instante: el abanico no tiene nada que avisar.
    expect(onGathered).not.toHaveBeenCalled();
  });
});
