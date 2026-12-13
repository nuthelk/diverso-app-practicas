import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { pillRadius, timingConfig, Timings, useReduceMotion, useTheme } from '@/ui/theme';

const HEIGHT = 8;
/** Ancho del tramo que recorre la pista cuando no hay porcentaje. */
const SWEEP_WIDTH = 40;

/**
 * Barra de la actualización. Con [percent] se llena hasta ahí (la descarga informa sus bytes). Con `null`
 * no se conoce el avance (la instalación la hace Android): un tramo recorre la pista en bucle, sin
 * inventar un número; con «Reducir movimiento» queda llena y quieta.
 */
export function UpdateProgressBar({ label, percent }: { label: string; percent: number | null }) {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={percent === null ? undefined : { min: 0, max: 100, now: percent }}
      accessibilityState={percent === null ? { busy: true } : undefined}
      style={[styles.track, { backgroundColor: p.tonal }]}
    >
      {percent === null && !reduceMotion ? (
        <Sweep color={p.ink} />
      ) : (
        <View testID="update-progress-fill" style={[styles.fill, { backgroundColor: p.ink, width: `${percent ?? 100}%` }]} />
      )}
    </View>
  );
}

/** El tramo que entra por la izquierda y sale por la derecha, en bucle. */
function Sweep({ color }: { color: string }) {
  const position = useSharedValue(0);

  useEffect(() => {
    position.set(withRepeat(withTiming(1, timingConfig(Timings.installSweep, false)), -1, false));
    return () => cancelAnimation(position);
  }, [position]);

  const sweepStyle = useAnimatedStyle(() => ({ left: `${position.get() * (100 + SWEEP_WIDTH) - SWEEP_WIDTH}%` }));

  return <Animated.View testID="update-progress-sweep" style={[styles.fill, styles.sweep, { backgroundColor: color }, sweepStyle]} />;
}

const styles = StyleSheet.create({
  track: { height: HEIGHT, borderRadius: pillRadius(HEIGHT), overflow: 'hidden' },
  fill: { height: HEIGHT, borderRadius: pillRadius(HEIGHT) },
  sweep: { position: 'absolute', width: `${SWEEP_WIDTH}%` },
});
