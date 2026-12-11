import type { StyleProp, ViewStyle } from 'react-native';

import type { Coordinates } from '@/core';
import { Button } from '@/ui/components';

import { openDirections } from '../device/directions';

/**
 * «Cómo llegar» (botón de texto de la marca con la flecha de navegación): abre las rutas de Google
 * Maps hasta el punto de encuentro. Solo se pinta si el plan tiene coordenadas; si el mapa no abre,
 * el aviso sale en el `SnackbarHost` de la pantalla.
 */
export function DirectionsButton({ coordinates, style }: { coordinates: Coordinates; style?: StyleProp<ViewStyle> }) {
  return (
    <Button
      variant="text"
      icon="navigation"
      label="Cómo llegar"
      accessibilityLabel="Cómo llegar al punto de encuentro"
      accessibilityHint="Abre Google Maps con la ruta"
      onPress={() => void openDirections(coordinates)}
      style={style}
    />
  );
}
