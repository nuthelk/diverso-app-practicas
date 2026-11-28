import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from '@/ui/components';
import { timingConfig, Timings, useReduceMotion, useTheme, type TimingToken } from '@/ui/theme';

const SIZE = 84;
const TICK = 40;
/** Demoras del mockup (`animation-delay`): el pop a los 120 ms, el anillo a los 300 y el tick a los 480. */
const POP_DELAY = 120;
const RING_DELAY = 300;
const TICK_DELAY = 480;
/** El anillo va de opacidad .6 y escala .8 a 0 y 1,6 (`fcRing`); antes de arrancar ya está en .6/.8 (`backwards`). */
const RING_FROM_OPACITY = 0.6;
const RING_FROM_SCALE = 0.8;
const RING_TO_SCALE = 1.6;

/**
 * Check de la confirmación (`FinalConfirmacion`): un círculo de la marca de 84 que hace pop (escala
 * 0 → 1 en 620 ms con el resorte `(.3, 1.6, .5, 1)`), un anillo de la marca que se expande y se apaga
 * detrás (900 ms enfática) y el tick que se dibuja de izquierda a derecha (360 ms enfática): sin
 * `react-native-svg` (D-d), el tick es el `check` de Feather en un recorte que crece. Se anima una
 * sola vez al montar; con reduce motion está entero desde el principio (sin pop, sin anillo, con el
 * tick dibujado). Decorativo: el título dice lo mismo.
 */
export function ConfirmationCheck() {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  const pop = useSharedValue(0);
  const ring = useSharedValue(0);
  const tick = useSharedValue(0);
  const played = useRef(false);

  useEffect(() => {
    if (reduceMotion) {
      // Reduce motion puede llegar un render después de montar: salta al final.
      for (const value of [pop, ring, tick]) {
        cancelAnimation(value);
        value.set(1);
      }
      return;
    }
    if (played.current) return;
    played.current = true;
    const play = (delay: number, token: TimingToken) =>
      withDelay(delay, withTiming(1, timingConfig(token, false)), ReduceMotion.Never);
    pop.set(play(POP_DELAY, Timings.checkPop));
    ring.set(play(RING_DELAY, Timings.checkRing));
    tick.set(play(TICK_DELAY, Timings.checkTick));
  }, [reduceMotion, pop, ring, tick]);

  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const ringStyle = useAnimatedStyle(() => {
    const t = ring.get();
    return {
      opacity: t >= 1 ? 0 : RING_FROM_OPACITY * (1 - t),
      transform: [{ scale: RING_FROM_SCALE + (RING_TO_SCALE - RING_FROM_SCALE) * t }],
    };
  });
  const tickStyle = useAnimatedStyle(() => ({ width: TICK * tick.get() }));

  return (
    <View
      testID="confirmation-check"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.box}
    >
      <Animated.View testID="confirmation-ring" style={[styles.circle, { backgroundColor: p.brand }, ringStyle]} />
      <Animated.View testID="confirmation-pop" style={[styles.circle, { backgroundColor: p.brand }, popStyle]}>
        <Animated.View testID="confirmation-tick" style={[styles.tick, tickStyle]}>
          <Icon name="check" size={TICK} color={p.onBrand} style={styles.tickIcon} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE },
  circle: { position: 'absolute', top: 0, left: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2 },
  // El recorte arranca en el borde izquierdo del ícono (centrado en el círculo) y crece hacia la derecha.
  tick: { position: 'absolute', top: (SIZE - TICK) / 2, left: (SIZE - TICK) / 2, height: TICK, overflow: 'hidden' },
  tickIcon: { width: TICK, height: TICK },
});
