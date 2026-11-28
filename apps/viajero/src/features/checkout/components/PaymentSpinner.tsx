import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Icon } from '@/ui/components';
import { timingConfig, Timings, useReduceMotion, useTheme } from '@/ui/theme';

const SIZE = 112;
const STROKE = 6;
/** El círculo del SVG (r = 50 en 112) con su trazo de 6: de 3 a 109. */
const RING = 106;
const RING_INSET = (SIZE - RING) / 2;
/** El círculo blanco del candado: `inset: 18px` (76 de diámetro). */
const CENTER_INSET = 18;
const CENTER = SIZE - 2 * CENTER_INSET;
/**
 * El arco del mockup va de las 12 a las 3 (`M56 6 A50 50 0 0 1 106 56`); un borde superior pinta de
 * las 10:30 a la 1:30, así que arranca girado 45° para quedar igual en reposo (reduce motion).
 */
const ARC_START = 45;

/**
 * Arco de «Confirmando tu pago» (`FinalPago`): pista `border` de 6 con un cuarto de arco de la marca
 * que gira (una vuelta cada 1100 ms, lineal, en bucle: `fpgSpin`) alrededor del candado sobre un
 * círculo `surface`. Sin `react-native-svg` (D-d): la pista y el arco son bordes redondos; el arco
 * es solo el borde de arriba. Con reduce motion queda quieto en el cuarto del mockup. Decorativo.
 */
export function PaymentSpinner() {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  const turn = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(turn);
    turn.set(0);
    if (reduceMotion) return;
    turn.set(withRepeat(withTiming(1, timingConfig(Timings.paymentSpin, false)), -1, false));
    return () => cancelAnimation(turn);
  }, [reduceMotion, turn]);

  const arcStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${ARC_START + turn.get() * 360}deg` }] }));

  return (
    <View
      testID="payment-spinner"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.box}
    >
      <View testID="payment-spinner-track" style={[styles.ring, { borderColor: p.border }]} />
      <Animated.View
        testID="payment-spinner-arc"
        style={[
          styles.ring,
          {
            borderTopColor: p.brand,
            borderRightColor: 'transparent',
            borderBottomColor: 'transparent',
            borderLeftColor: 'transparent',
          },
          arcStyle,
        ]}
      />
      <View testID="payment-spinner-center" style={[styles.center, { backgroundColor: p.surface }]}>
        <Icon name="lock" size={34} color={p.brand} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE },
  ring: {
    position: 'absolute',
    top: RING_INSET,
    left: RING_INSET,
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: STROKE,
  },
  center: {
    position: 'absolute',
    top: CENTER_INSET,
    left: CENTER_INSET,
    width: CENTER,
    height: CENTER,
    borderRadius: CENTER / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
