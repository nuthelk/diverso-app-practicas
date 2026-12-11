import { Linking } from 'react-native';

import type { Coordinates } from '@/core';

import { showSnackbar } from '../components/snackbar';

/** Decimales del destino: 6 son ~10 cm, de sobra para un punto de encuentro. */
const DECIMALS = 6;

/** El aviso si el mapa no se puede abrir: la dirección sigue a la vista para buscarla a mano. */
export const DIRECTIONS_FAILED_MESSAGE = 'No pudimos abrir Google Maps. Busca el punto de encuentro en tu app de mapas.';

/**
 * Rutas de Google Maps hasta [point] (Maps URLs: no piden clave de API). El destino va en decimales
 * fijos (nunca notación científica) y la coma como %2C, como pide la documentación.
 */
export function directionsUrl(point: Coordinates): string {
  const destination = `${point.latitude.toFixed(DECIMALS)}%2C${point.longitude.toFixed(DECIMALS)}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
}

/**
 * «Cómo llegar»: abre las rutas hasta el punto de encuentro. Es https: abre la app de Google Maps si
 * está instalada y, si no, el navegador, sin `canOpenURL` ni `<queries>` en Android 11+ (como
 * `open-support-chat`). Si no se puede abrir, lo avisa (`SnackbarHost` de la pantalla): nunca se rompe.
 */
export async function openDirections(point: Coordinates): Promise<void> {
  try {
    await Linking.openURL(directionsUrl(point));
  } catch {
    showSnackbar(DIRECTIONS_FAILED_MESSAGE);
  }
}
