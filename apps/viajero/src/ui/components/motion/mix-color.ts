import { interpolateColor } from 'react-native-reanimated';

/**
 * Color entre [from] (t = 0) y [to] (t = 1) para un estilo animado (worklet). En los extremos
 * devuelve el token tal cual: en reposo el componente pinta exactamente el color de la paleta (y
 * no un `rgba(…)` recalculado); fuera de [0, 1] se queda en el extremo más cercano.
 */
export function mixColor(t: number, from: string, to: string): string {
  'worklet';
  if (t <= 0) return from;
  if (t >= 1) return to;
  return interpolateColor(t, [0, 1], [from, to]);
}
