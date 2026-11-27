import { ReduceMotion, withTiming, type EntryAnimationsValues, type LayoutAnimation } from 'react-native-reanimated';

import { easingFor, Timings } from '@/ui/theme';

// Fuera del worklet: `easingFor` es JS normal (L16, gotcha 3). Reduce motion lo decide quien lo usa
// (sin `entering`), no Reanimated (D-h).
const config = { duration: Timings.menu.duration, easing: easingFor(Timings.menu.easing), reduceMotion: ReduceMotion.Never };

/**
 * Entrada de un menú desplegable (`fdMenu`, 260 ms con el resorte de las hojas): de opacidad 0, 6 px
 * más arriba y al 97 % a su lugar, creciendo desde arriba (`transformOrigin: 'top'` en el estilo).
 * Con reduce motion no se pasa (aparece de una).
 */
export function menuEntering(_values: EntryAnimationsValues): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -6 }, { scale: 0.97 }] },
    animations: {
      opacity: withTiming(1, config),
      transform: [{ translateY: withTiming(0, config) }, { scale: withTiming(1, config) }],
    },
  };
}
