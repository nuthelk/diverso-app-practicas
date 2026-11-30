import type { ImageSourcePropType } from 'react-native';

/**
 * Las 3 fotos del abanico del login (OK-4), en UN solo lugar. Son provisionales (Unsplash, créditos
 * y licencia en `assets/login/README.md`): para cambiarlas basta con reemplazar los archivos o estos
 * `require`. El login no tiene sesión y el catálogo solo se lee con sesión: por eso son locales.
 */
export const LOGIN_FAN_PHOTOS = {
  /** Detrás, a la izquierda: calle de zócalos de Guatapé. */
  left: require('@/assets/login/guatape.jpg') as ImageSourcePropType,
  /** Adelante: la Piedra del Peñol. */
  center: require('@/assets/login/penol.jpg') as ImageSourcePropType,
  /** Detrás, a la derecha: Santa Fe de Antioquia. */
  right: require('@/assets/login/santa-fe.jpg') as ImageSourcePropType,
} as const;
