import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffectEvent } from 'react';
import { BackHandler } from 'react-native';

import { safeGoBack } from './safe-go-back';

/**
 * «Volver» de una pantalla de pila y el back de Android con el MISMO destino. Devuelve el «Volver»
 * del botón (`safeGoBack` a [root], su raíz lógica). Mientras la pantalla tiene el foco escucha el back
 * de Android: con historial lo deja al navegador (devuelve false); sin historial (abierta en frío por
 * un enlace directo, la vuelta de Wompi o una recarga, la pantalla es la única de su pila) Android
 * cerraría la app, así que hace lo de «Volver» y lo da por atendido. Es el criterio de la ficha del
 * plan (T10, «sin historial, el back va a Explorar»). Se suscribe al tomar el foco, después que el
 * navegador, así `BackHandler` la llama primero; con una hoja (`Modal`) abierta el back es de la hoja.
 */
export function useSafeBack(root: string): () => void {
  const router = useRouter();
  const goBack = useCallback(() => safeGoBack(router, root), [router, root]);
  const onHardwareBack = useEffectEvent((): boolean => {
    if (router.canGoBack()) return false;
    goBack();
    return true;
  });
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => onHardwareBack());
      return () => subscription.remove();
    }, []),
  );
  return goBack;
}
