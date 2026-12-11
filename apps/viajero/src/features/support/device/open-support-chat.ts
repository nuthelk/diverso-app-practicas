import { Linking } from 'react-native';

import { showSnackbar } from '@/features/shared/components/snackbar';

import { chatFailedMessage, whatsAppUrl } from '../model/support-link';

/**
 * Abre la conversación de ayuda con [message] ya escrito (D-h). `wa.me` es https: abre WhatsApp si
 * está instalado y, si no, el navegador, sin `canOpenURL` ni `<queries>` en Android 11+; en web abre
 * una pestaña nueva con WhatsApp Web. Si no se puede abrir, el aviso da el número para escribir a mano
 * (`SnackbarHost` de la pantalla): nunca se rompe.
 */
export async function openSupportChat(number: string, message: string): Promise<void> {
  const url = whatsAppUrl(number, message);
  if (url === null) return;
  try {
    await Linking.openURL(url);
  } catch {
    showSnackbar(chatFailedMessage(number));
  }
}
