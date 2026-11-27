import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type AnimatedStyle } from 'react-native-reanimated';

import {
  PressScale,
  pressTimingFor,
  timingConfig,
  useReduceMotion,
  type PressKind,
  type TimingToken,
} from '@/ui/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type StyleEntry = AnimatedStyle<StyleProp<ViewStyle>>;

/**
 * Aplana los arreglos anidados de [style] a un solo nivel SIN fusionar los objetos: un estilo animado
 * tiene que llegar entero a Reanimated (`StyleSheet.flatten` lo rompería). Además las utilidades de
 * Jest de Reanimated no soportan arreglos anidados (`getAnimatedStyle` revienta con ellos).
 */
function flattenStyles(style: StyleProp<StyleEntry>, into: StyleEntry[] = []): StyleEntry[] {
  if (Array.isArray(style)) {
    for (const entry of style) flattenStyles(entry as StyleProp<StyleEntry>, into);
  } else if (style) {
    into.push(style as StyleEntry);
  }
  return into;
}

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  /**
   * Cuánto se achica al presionar: el tipo de control del mockup (`rail` .97, `list` .985, `chip`
   * .96, `cta` .98) o una escala propia. Por defecto, `list`.
   */
  scale?: PressKind | number;
  /** Duración y curva; por defecto las del tipo (`pressTimingFor`), o las de tarjeta con una escala propia. */
  timing?: TimingToken;
  /** Estilo fijo o animado (no función). Un `transform` propio lo pisa la escala. */
  style?: StyleProp<StyleEntry>;
}

/**
 * `Pressable` que se achica al presionar y vuelve al soltar, con la curva del mockup (S2). Avisa
 * `onPressIn`/`onPressOut` a quien lo usa (las primitivas guardan ahí su estado «presionado», que
 * es lo que alcanzan las pruebas: gotcha 1 de T2). Con reduce motion no escala.
 */
export function PressableScale({ scale = 'list', timing, style, onPressIn, onPressOut, children, ...rest }: PressableScaleProps) {
  const reduceMotion = useReduceMotion();
  const current = useSharedValue(1);
  const pressed = reduceMotion ? 1 : typeof scale === 'number' ? scale : PressScale[scale];
  const config = timingConfig(timing ?? pressTimingFor(typeof scale === 'number' ? 'list' : scale), reduceMotion);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: current.get() }] }));

  const handlePressIn = (event: GestureResponderEvent) => {
    current.set(withTiming(pressed, config));
    onPressIn?.(event);
  };
  const handlePressOut = (event: GestureResponderEvent) => {
    current.set(withTiming(1, config));
    onPressOut?.(event);
  };

  return (
    <AnimatedPressable {...rest} onPressIn={handlePressIn} onPressOut={handlePressOut} style={[...flattenStyles(style), animatedStyle]}>
      {children}
    </AnimatedPressable>
  );
}
