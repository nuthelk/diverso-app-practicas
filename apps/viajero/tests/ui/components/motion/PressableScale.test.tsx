import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { PressableScale } from '@/ui/components/motion';

import { advanceTime, animatedTransform } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderWithTheme } from '../../support/render-with-theme';

/**
 * Presión con escala animada (S2: carriles .97, listas .985, chips .96, CTA .98). Las curvas salen
 * de los `<style>` de los mockups: tarjetas `transform 160ms var(--e)`, CTA `transform 140ms`
 * (`ease`), chips `transform 120ms` (`ease`).
 */
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function renderButton(props: Partial<Parameters<typeof PressableScale>[0]> = {}) {
  await renderWithTheme(
    <PressableScale accessibilityRole="button" accessibilityLabel="Abrir plan" {...props}>
      <Text>Plan</Text>
    </PressableScale>,
  );
  return screen.getByRole('button', { name: 'Abrir plan' });
}

const scaleOf = (el: Parameters<typeof animatedTransform>[0]) => animatedTransform(el, 'scale') ?? 1;

describe('PressableScale', () => {
  it('al presionar se achica hasta la escala de su tipo en 160 ms y al soltar vuelve a 1', async () => {
    const button = await renderButton({ scale: 'rail' });
    expect(scaleOf(button)).toBe(1);

    await fireEvent(button, 'pressIn');
    await advanceTime(60);
    const midway = scaleOf(button);
    expect(midway).toBeLessThan(1);
    expect(midway).toBeGreaterThan(0.97);

    await advanceTime(200);
    expect(scaleOf(button)).toBeCloseTo(0.97, 5);

    await fireEvent(button, 'pressOut');
    await advanceTime(200);
    expect(scaleOf(button)).toBeCloseTo(1, 5);
  });

  it.each([
    ['list', 0.985],
    ['chip', 0.96],
    ['cta', 0.98],
  ] as const)('tipo %s: escala %d', async (scale, expected) => {
    const button = await renderButton({ scale });
    await fireEvent(button, 'pressIn');
    await advanceTime(300);
    expect(scaleOf(button)).toBeCloseTo(expected, 5);
  });

  it('acepta una escala propia', async () => {
    const button = await renderButton({ scale: 0.9 });
    await fireEvent(button, 'pressIn');
    await advanceTime(300);
    expect(scaleOf(button)).toBeCloseTo(0.9, 5);
  });

  it('el CTA llega en 140 ms', async () => {
    const cta = await renderButton({ scale: 'cta' });
    await fireEvent(cta, 'pressIn');
    await advanceTime(150);
    expect(scaleOf(cta)).toBeCloseTo(0.98, 5);
  });

  it('el chip llega en 120 ms', async () => {
    const chip = await renderButton({ scale: 'chip' });
    await fireEvent(chip, 'pressIn');
    await advanceTime(130);
    expect(scaleOf(chip)).toBeCloseTo(0.96, 5);
  });

  it('una tarjeta todavía no llegó a los 120 ms', async () => {
    const card = await renderButton({ scale: 'list' });
    await fireEvent(card, 'pressIn');
    await advanceTime(100);
    expect(scaleOf(card)).toBeGreaterThan(0.985 + 1e-4);
  });

  it('sigue avisando onPressIn, onPressOut y onPress a quien lo usa', async () => {
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    const onPress = jest.fn();
    const button = await renderButton({ onPressIn, onPressOut, onPress });

    await fireEvent(button, 'pressIn');
    await fireEvent(button, 'pressOut');
    await fireEvent.press(button);
    expect(onPressIn).toHaveBeenCalled();
    expect(onPressOut).toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('con reduce motion no se escala', async () => {
    enableReduceMotion();
    const button = await renderButton({ scale: 'rail' });
    await settleReduceMotion();

    await fireEvent(button, 'pressIn');
    await advanceTime(300);
    expect(scaleOf(button)).toBe(1);
  });

  it('conserva el estilo propio', async () => {
    const button = await renderButton({ style: { borderRadius: 22, padding: 8 } });
    expect(button).toHaveStyle({ borderRadius: 22, padding: 8 });
  });
});
