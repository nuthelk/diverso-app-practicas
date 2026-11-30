import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * «Reducir movimiento» del sistema, reactivo (D-h). `useReducedMotion()` de Reanimated lee el valor
 * una vez, al arrancar la app, y no se entera si la persona lo cambia con la app abierta; este hook
 * sigue a `AccessibilityInfo` (consulta + evento `reduceMotionChanged`).
 *
 * Un solo almacén para toda la app: la primera suscripción consulta y escucha, la última que se va
 * deja de escuchar. Mientras no llegó ninguna respuesta vale el valor de arranque de Reanimated, así
 * no se anima un cuadro de más con reduce motion encendido.
 */
let systemValue: boolean | null = null;
/** Sube con cada evento y con cada vuelta a cero: una respuesta de una consulta anterior se ignora. */
let generation = 0;
let subscription: { remove: () => void } | null = null;
const listeners = new Set<() => void>();

function publish(value: boolean) {
  if (systemValue === value) return;
  systemValue = value;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    const asked = ++generation;
    subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      generation++;
      publish(enabled);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (generation === asked) publish(enabled);
      },
      // Sin respuesta se queda el valor de arranque.
      () => {},
    );
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    subscription?.remove();
    subscription = null;
    systemValue = null;
    generation++;
  };
}

/** true si la persona pidió reducir el movimiento (las animaciones pasan a ~0 o a un fundido). */
export function useReduceMotion(): boolean {
  const atStartup = useReducedMotion();
  return useSyncExternalStore(
    subscribe,
    () => systemValue ?? atStartup,
    () => atStartup,
  );
}
