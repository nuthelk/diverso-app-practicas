import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Icon, Text } from '@/ui/components';
import { Radii, timingConfig, Timings, useReduceMotion, useTheme } from '@/ui/theme';

import type { PaymentStep, PaymentStepState } from '../model/payment-steps';
import { font } from './checkout-type';

const MARK = 28;
const DOT = 10;
/** Opacidad baja del pulso (`fpgPulse`: .35 → 1 → .35). */
const PULSE_LOW = 0.35;
const doneType = font(15, '700');
const upcomingType = font(15, '600');

/** Lo que el lector de pantalla dice de cada paso. */
const STATE_LABEL: Record<PaymentStepState, string> = { done: 'hecho', active: 'en curso', upcoming: 'por hacer' };

/**
 * Los tres pasos de «Confirmando tu pago» (`FinalPago`) en una tarjeta de radio 24: hecho = círculo
 * de la marca con el check, en curso = círculo menta con un punto de la marca que late (opacidad
 * .35 ↔ 1 en 1600 ms; quieto con reduce motion), por hacer = círculo con borde `handle` y el texto
 * `muted`. Cada paso es una parada del lector con su estado.
 */
export function PaymentStepList({ steps }: { steps: readonly PaymentStep[] }) {
  const p = useTheme().palette;
  return (
    <View testID="payment-steps" style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
      {steps.map((step) => (
        <View
          key={step.label}
          testID={`payment-step-${step.label}`}
          accessible
          accessibilityLabel={`${step.label}: ${STATE_LABEL[step.state]}`}
          style={styles.row}
        >
          <StepMark state={step.state} />
          <Text
            height={null}
            style={[
              step.state === 'upcoming' ? upcomingType : doneType,
              styles.label,
              { color: step.state === 'upcoming' ? p.muted : p.ink },
            ]}
          >
            {step.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

function StepMark({ state }: { state: PaymentStepState }) {
  const p = useTheme().palette;
  switch (state) {
    case 'done':
      return (
        <View testID="payment-step-mark-done" style={[styles.mark, { backgroundColor: p.brand }]}>
          <Icon name="check" size={15} color={p.onBrand} />
        </View>
      );
    case 'active':
      return <ActiveMark />;
    case 'upcoming':
      return <View testID="payment-step-mark-upcoming" style={[styles.mark, styles.upcoming, { borderColor: p.handle }]} />;
  }
}

/** Círculo menta del paso en curso, que late (`fpgPulse`, `ease-in-out` en cada sentido). */
function ActiveMark() {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  const opacity = useSharedValue(PULSE_LOW);

  useEffect(() => {
    cancelAnimation(opacity);
    if (reduceMotion) {
      opacity.set(1);
      return;
    }
    opacity.set(PULSE_LOW);
    opacity.set(withRepeat(withTiming(1, timingConfig(Timings.paymentPulse, false)), -1, true));
    return () => cancelAnimation(opacity);
  }, [reduceMotion, opacity]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View testID="payment-step-mark-active" style={[styles.mark, { backgroundColor: p.mint }, pulseStyle]}>
      <View style={[styles.dot, { backgroundColor: p.brand }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: Radii.bar, padding: 18, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: { width: MARK, height: MARK, borderRadius: MARK / 2, alignItems: 'center', justifyContent: 'center' },
  upcoming: { borderWidth: 2 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  label: { flex: 1, minWidth: 0 },
});
