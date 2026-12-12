import type { ImageMetadata } from 'astro';
import type { PhotoName } from './photo-credits';

/** Capturas reales de la app del viajero, en `src/assets/screens/` (ver el README para repetirlas). */
export type ScreenName =
  | 'plan-rio-claro'
  | 'plan-guatape'
  | 'plan-puente-occidente'
  | 'plan-comuna-13'
  | 'explore'
  | 'explore-dark'
  | 'compare'
  | 'checkout'
  | 'bookings';

type ImageModules = Record<string, { default: ImageMetadata }>;

const photos: ImageModules = import.meta.glob<{ default: ImageMetadata }>('/src/assets/photos/*.jpg', { eager: true });
const screens: ImageModules = import.meta.glob<{ default: ImageMetadata }>('/src/assets/screens/*.png', { eager: true });

function imageAt(modules: ImageModules, path: string): ImageMetadata {
  const found = modules[path];
  if (!found) throw new Error(`Falta la imagen ${path}`);
  return found.default;
}

/** Foto fuente por nombre; Astro la sirve en AVIF y WebP con `<Picture>`. */
export const photoOf = (name: PhotoName): ImageMetadata => imageAt(photos, `/src/assets/photos/${name}.jpg`);

/** Captura de la app por nombre. */
export const screenOf = (name: ScreenName): ImageMetadata => imageAt(screens, `/src/assets/screens/${name}.png`);
