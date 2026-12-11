import { StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  withTiming,
  type EntryAnimationsValues,
  type ExitAnimationsValues,
  type LayoutAnimation,
} from 'react-native-reanimated';

import { easingFor, manropeFamily, Radii, Timings, useReduceMotion, useTheme, type TypeStyle } from '@/ui/theme';

import { Text } from './Text';

/** 14/600/20 (`FinalReservaDetalle`: el aviso de cancelar ocupa dos líneas). */
const messageType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), lineHeight: 20, letterSpacing: 0 };

/** Desde cuánto más abajo entra y cuánto baja al irse (`translateY(20px)` / `translateY(10px)` de `frdSnack`). */
const ENTER_DISTANCE = 20;
const EXIT_DISTANCE = 10;

// Fuera de los worklets: `easingFor` es JS normal (la curva que devuelve sí corre en el hilo de UI).
// Reduce motion lo decide el componente (sin entrada ni salida), no Reanimated (D-h).
const enterConfig = { duration: Timings.snackbarIn.duration, easing: easingFor(Timings.snackbarIn.easing), reduceMotion: ReduceMotion.Never };
const exitConfig = { duration: Timings.snackbarOut.duration, easing: easingFor(Timings.snackbarOut.easing), reduceMotion: ReduceMotion.Never };

/** Entrada del aviso (worklet de Reanimated): de transparente y 20 px abajo a su lugar, enfática. */
export function snackbarEntering(_values: EntryAnimationsValues): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: ENTER_DISTANCE }] },
    animations: { opacity: withTiming(1, enterConfig), transform: [{ translateY: withTiming(0, enterConfig) }] },
  };
}

/** Salida del aviso: baja 10 px mientras se apaga. */
export function snackbarExiting(_values: ExitAnimationsValues): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: { opacity: withTiming(0, exitConfig), transform: [{ translateY: withTiming(EXIT_DISTANCE, exitConfig) }] },
  };
}

export interface SnackbarProps {
  message: string;
  /** Distancia desde el fondo de su contenedor (20 sobre la barra; más si hay una barra de acciones). */
  bottomOffset?: number;
}

/**
 * Aviso flotante Niebla: fondo `inverse`, radio 16, a 16 de los bordes. Entra subiendo 20 px y se va
 * bajando 10 px mientras se apaga (`frdSnack`, curva enfática); con reduce motion aparece y se va de
 * una. Solo dibuja; cuándo se muestra y cuánto dura lo decide `SnackbarHost`
 * (`features/shared/components/snackbar`). Se anuncia como alerta (región viva educada).
 */
export function Snackbar({ message, bottomOffset = 20 }: SnackbarProps) {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  return (
    <View testID="snackbar-layer" pointerEvents="box-none" style={[styles.layer, { bottom: bottomOffset }]}>
      <Animated.View
        testID="snackbar"
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        entering={reduceMotion ? undefined : snackbarEntering}
        exiting={reduceMotion ? undefined : snackbarExiting}
        style={[styles.bubble, { backgroundColor: p.inverse }]}
      >
        <Text style={[messageType, { color: p.onInverse }]}>{message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 16 },
  bubble: { borderRadius: Radii.snackbar, paddingVertical: 14, paddingHorizontal: 16 },
});
