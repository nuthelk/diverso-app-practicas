export type Device = 'android' | 'ios' | 'desktop';

/**
 * Dispositivo de quien visita: Android, iPhone/iPad (incluye iPadOS, que se anuncia como Mac con pantalla táctil)
 * o computador.
 *
 * Es autocontenida a propósito: `BaseLayout.astro` serializa su código en el script que corre antes de pintar, así que no
 * puede usar nada de fuera de la función.
 */
export function detectDevice(userAgent: string, maxTouchPoints: number): Device {
  if (/Android/i.test(userAgent)) return 'android';
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'ios';
  // iPadOS 13+ se anuncia como Mac: lo delata la pantalla táctil (un Mac de verdad reporta 0 puntos).
  if (/Macintosh/.test(userAgent) && maxTouchPoints > 1) return 'ios';
  return 'desktop';
}
