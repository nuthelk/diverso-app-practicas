import { fireEvent, screen } from '@testing-library/react-native';

export const LOGIN_FAN_SIDES = ['left', 'center', 'right'] as const;
export type LoginFanSide = (typeof LOGIN_FAN_SIDES)[number];

/**
 * Avisa que terminaron de cargar las fotos del abanico del login ([sides]; por defecto las tres),
 * como el `onLoadEnd` de `Image` en el dispositivo (llega al cargar o al fallar). En Jest las
 * imágenes no cargan solas: sin esto el abanico espera hasta su tope (`FAN_PHOTOS_WAIT_LIMIT_MS`).
 */
export async function loadLoginFanPhotos(sides: readonly LoginFanSide[] = LOGIN_FAN_SIDES) {
  for (const side of sides) {
    await fireEvent(screen.getByTestId(`login-fan-${side}-image`, { includeHiddenElements: true }), 'loadEnd');
  }
}
