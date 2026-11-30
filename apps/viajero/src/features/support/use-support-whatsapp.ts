import { whatsAppNumber } from '@/core';
import { useDependencies } from '@/composition';

/**
 * El WhatsApp de ayuda listo para `wa.me`, o null. Es la regla de visibilidad de la ayuda: sin un
 * número válido no se dibuja ningún botón (nada que no lleve a ningún lado). En la app sale de
 * `SUPPORT_WHATSAPP` (`diverso-config.ts`, OK-2); en las pruebas, del doble de las dependencias.
 */
export function useSupportWhatsApp(): string | null {
  return whatsAppNumber(useDependencies().supportWhatsApp);
}
