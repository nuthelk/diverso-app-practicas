import { $ } from '@/scripts/dom.client';

/**
 * En computador el archivo no sirve de nada: el botón del hero lleva al código QR de la sección de descarga
 * (`data-device` lo pone el script de BaseLayout.astro antes de pintar).
 */
export function initDesktopLink(): void {
  if (document.documentElement.dataset.device !== 'desktop') return;
  const heroApk = $<HTMLAnchorElement>('#hero-apk');
  heroApk?.setAttribute('href', '#descarga');
  heroApk?.removeAttribute('download');
}
