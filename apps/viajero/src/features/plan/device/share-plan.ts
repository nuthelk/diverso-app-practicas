import { Share } from 'react-native';

import type { Plan } from '@/core';
import { showSnackbar } from '@/features/shared/components/snackbar';

import { planShareMessage, SHARE_FAILED_MESSAGE } from '../model/share-text';

/**
 * «Compartir plan»: abre el menú de compartir del sistema con el texto del plan. Cerrarlo sin compartir no es
 * un error: en Android e iOS la promesa se cumple igual y en la web rechaza con `AbortError`. Si de verdad no
 * se puede compartir, lo avisa (`SnackbarHost` de la pantalla): nunca se rompe.
 */
export async function sharePlan(plan: Plan): Promise<void> {
  try {
    await Share.share({ message: planShareMessage(plan) });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return;
    showSnackbar(SHARE_FAILED_MESSAGE);
  }
}
