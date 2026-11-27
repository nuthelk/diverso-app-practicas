import { Children, isValidElement, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  ReduceMotion,
  withDelay,
  withTiming,
  type EntryAnimationsValues,
  type LayoutAnimation,
} from 'react-native-reanimated';

import { easingFor, Entrances, staggerDelay, Stagger as StaggerTokens, useReduceMotion } from '@/ui/theme';

export type EntranceName = keyof typeof Entrances;

/** Desde dónde entra: de abajo (todas) o de costado (la lista de «Mis reservas» según el sentido). */
export type AppearFrom = 'below' | 'right' | 'left';

export interface AppearOptions {
  /** Posición en el escalonado (0, 1, 2…; a partir del quinto ya no se demora más). */
  index?: number;
  /** Duración y distancia de la entrada (`Entrances`); por defecto la de Explorar (640 ms, 18 px). */
  entrance?: EntranceName;
  /** Milisegundos por ítem: 60 (`Stagger.step`) o 50 en listas densas (`Stagger.tightStep`). */
  step?: number;
  /** Demora base antes del primero (la confirmación espera el pop del check: 380 ms). */
  delay?: number;
}

export interface AppearTiming {
  delay: number;
  duration: number;
  distance: number;
}

/** Cuándo y cuánto entra un bloque; `null` con reduce motion (sin entrada: aparece de una, sin demora). */
export function appearTiming(
  { index = 0, entrance = 'explore', step = StaggerTokens.step, delay = 0 }: AppearOptions,
  reduceMotion: boolean,
): AppearTiming | null {
  if (reduceMotion) return null;
  const { duration, distance } = Entrances[entrance];
  return { delay: delay + staggerDelay(index, false, step), duration, distance };
}

/**
 * `entering` de Reanimated (worklet propio): opacidad 0 → 1 y desplazamiento → 0 con la curva
 * enfática, después de la demora. Como los `@keyframes` de los mockups (`from {opacity: 0;
 * transform: translateY(18px)}` con `animation-delay` y `backwards`).
 */
export function appearEntering({ delay, duration, distance }: AppearTiming, from: AppearFrom) {
  const easing = easingFor('emphasized');
  return (_values: EntryAnimationsValues): LayoutAnimation => {
    'worklet';
    const config = { duration, easing, reduceMotion: ReduceMotion.Never };
    const offset = from === 'left' ? -distance : distance;
    const settle = () => withDelay(delay, withTiming(0, config), ReduceMotion.Never);
    return {
      initialValues: {
        opacity: 0,
        transform: [from === 'below' ? { translateY: offset } : { translateX: offset }],
      },
      animations: {
        opacity: withDelay(delay, withTiming(1, config), ReduceMotion.Never),
        transform: [from === 'below' ? { translateY: settle() } : { translateX: settle() }],
      },
    };
  };
}

export interface AppearProps extends AppearOptions {
  from?: AppearFrom;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Un bloque que entra al montarse (S4: «entradas escalonadas»). Para que una lista se re-escalone al
 * cambiar (orden, pestaña) se le cambia la `key` a la lista. Ojo con listas virtualizadas: una
 * celda que se monta al hacer scroll también entra; escalonar solo lo que se ve al llegar.
 */
export function Appear({ index, entrance, step, delay, from = 'below', children, style, testID }: AppearProps) {
  const reduceMotion = useReduceMotion();
  const timing = appearTiming({ index, entrance, step, delay }, reduceMotion);
  return (
    <Animated.View testID={testID} style={style} entering={timing ? appearEntering(timing, from) : undefined}>
      {children}
    </Animated.View>
  );
}

export interface StaggerProps extends Omit<AppearOptions, 'index'> {
  from?: AppearFrom;
  children: ReactNode;
  /** Estilo de cada bloque. */
  itemStyle?: StyleProp<ViewStyle>;
}

/** Envuelve a cada hijo en un `Appear` con su índice (los nulos no cuentan). */
export function Stagger({ children, itemStyle, ...options }: StaggerProps) {
  return Children.toArray(children).map((child, index) => (
    <Appear key={isValidElement(child) && child.key != null ? child.key : index} index={index} style={itemStyle} {...options}>
      {child}
    </Appear>
  ));
}
