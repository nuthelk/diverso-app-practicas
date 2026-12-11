import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { planTopBarMetrics } from '../../plan/components/PlanTopBar';

/**
 * Lo que comparten las pantallas con una foto arriba y una hoja que la monta 28 y scrollea con ella
 * (el detalle de la reserva y la página de la agencia): las medidas de `PlanTopBar` para una foto de
 * [heroHeight], el scroll leído en el hilo de UI y si la foto sigue debajo de la barra de estado.
 *
 * React solo se entera al cruzar el umbral (`scheduleOnRN`), no en cada cuadro. El umbral viaja en un
 * shared value y no como dependencia del manejador: en nativo Reanimated ignora las dependencias y el
 * worklet se quedaría con el del primer render (L12).
 */
export function useHeroTopBar(heroHeight: number) {
  const insets = useSafeAreaInsets();
  const metrics = planTopBarMetrics(insets.top, heroHeight);

  // La barra de estado de RN es una pila: si otra pantalla queda encima, la clara de esta no manda.
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const [photoOnTop, setPhotoOnTop] = useState(true);
  const scrollY = useSharedValue(0);
  const pastThreshold = useSharedValue(false);
  const thresholdValue = useSharedValue(metrics.threshold);
  useEffect(() => {
    thresholdValue.set(metrics.threshold);
  }, [metrics.threshold, thresholdValue]);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      const y = event.contentOffset.y;
      scrollY.set(y);
      const past = y >= thresholdValue.get();
      if (past !== pastThreshold.get()) {
        pastThreshold.set(past);
        scheduleOnRN(setPhotoOnTop, !past);
      }
    },
  });

  return {
    metrics,
    scrollY,
    onScroll,
    /** La foto sigue bajo los botones: la barra de arriba es transparente y deja pasar los toques. */
    photoOnTop,
    /** Íconos claros en la barra de estado (la foto está debajo y la pantalla tiene el foco). */
    lightStatusBar: focused && photoOnTop,
  };
}
