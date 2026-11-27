import { useFocusEffect } from 'expo-router';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { noLineBreaks } from '@/core';
import { Snackbar } from '@/ui/components';
import { SnackbarDurations } from '@/ui/theme';

/**
 * `ScaffoldMessenger.showSnackBar` de Flutter: un aviso flotante (el `Snackbar` Niebla) que vive a
 * nivel de APP, no de pantalla. Por eso sobrevive a la navegación: la reseña dice «¡Gracias!»
 * y vuelve a «Mis reservas», que es donde se lee. Cada pantalla que muestra avisos pinta un
 * `<SnackbarHost />`; solo lo pinta la que tiene el foco (las de debajo en la pila no lo duplican).
 * Dura 3,8 s (`SnackbarDurations.long`; 3,2 s el corto, S2); uno nuevo reemplaza al anterior.
 */

export const SNACKBAR_DURATION_MS: number = SnackbarDurations.long;

/** Aire entre el aviso y el borde (o la barra de abajo de `FinalReservaDetalle`). */
const ABOVE_BAR = 20;

interface SnackbarMessage {
  id: number;
  text: string;
}

let current: SnackbarMessage | null = null;
let nextId = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of [...listeners]) listener();
}

/** Muestra [text] como aviso flotante durante [durationMs] (reemplaza el que hubiera). */
export function showSnackbar(text: string, durationMs: number = SNACKBAR_DURATION_MS): void {
  current = { id: ++nextId, text };
  if (timer !== null) clearTimeout(timer);
  const id = current.id;
  timer = setTimeout(() => hideSnackbar(id), durationMs);
  notify();
}

/** Quita el aviso (solo el de [id] si se indica: uno viejo no borra a uno nuevo). */
export function hideSnackbar(id?: number): void {
  if (current === null || (id !== undefined && current.id !== id)) return;
  current = null;
  if (timer !== null) clearTimeout(timer);
  timer = null;
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => current;

/** El aviso vigente (para pruebas y para el anfitrión). */
export function useCurrentSnackbar(): SnackbarMessage | null {
  return useSyncExternalStore(subscribe, read, read);
}

/**
 * Anfitrión del aviso en una pantalla. [bottomOffset]: distancia del aviso al borde de abajo; las
 * pestañas pasan `useTabBarClearance()` (sobre la barra flotante: 112 en `FinalPerfil`). Por
 * defecto, 20 más la zona segura de abajo.
 */
export function SnackbarHost({ bottomOffset }: { bottomOffset?: number }) {
  const bottom = useSafeAreaInsets().bottom;
  const snackbar = useCurrentSnackbar();
  const [focused, setFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  if (!snackbar || !focused) return null;
  // Uno nuevo reemplaza al anterior: con su propia `key`, el viejo sale y el nuevo entra.
  return (
    <Snackbar key={snackbar.id} message={noLineBreaks(snackbar.text)} bottomOffset={bottomOffset ?? ABOVE_BAR + bottom} />
  );
}
