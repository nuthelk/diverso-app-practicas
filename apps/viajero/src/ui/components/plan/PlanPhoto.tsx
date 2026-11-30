import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EMOJI_EXPERIENCE_CATEGORY, type ExperienceCategory } from '@/core';
import { useTheme } from '@/ui/theme';

import { Text } from '../Text';

export interface PlanPhotoProps {
  /** La foto real del plan (`plan.mainPhoto`); null si no tiene. */
  uri: string | null;
  /** Para el emoji de reemplazo. */
  category: ExperienceCategory;
  /** Clave de reciclaje de expo-image en listas (el id del plan). */
  recyclingKey?: string;
  /** expo-image ya dibujó la foto (`onDisplay`; no se llama con el emoji de reemplazo). */
  onDisplay?: () => void;
}

/**
 * Foto de un plan que llena su marco (el marco pone medidas, radio y `overflow: hidden`). Sin foto,
 * o si no carga, el emoji de la categoría sobre menta (lo de la tarjeta vieja, con la paleta nueva).
 * El fallo se recuerda por URL: si el marco recibe otra foto, se vuelve a intentar.
 */
export function PlanPhoto({ uri, category, recyclingKey, onDisplay }: PlanPhotoProps) {
  const p = useTheme().palette;
  const [failedUri, setFailedUri] = useState<string | null>(null);
  if (uri === null || failedUri === uri) {
    return (
      <View testID="plan-photo-fallback" style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: p.mint }]}>
        <Text accessible={false} importantForAccessibility="no" accessibilityElementsHidden height={null} style={styles.emoji}>
          {EMOJI_EXPERIENCE_CATEGORY[category]}
        </Text>
      </View>
    );
  }
  return (
    <Image
      testID="plan-photo-image"
      source={{ uri }}
      contentFit="cover"
      // Carriles y listas a 120 Hz: conserva el bitmap anterior entre cargas.
      recyclingKey={recyclingKey}
      style={StyleSheet.absoluteFill}
      onError={() => setFailedUri(uri)}
      onDisplay={onDisplay}
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  // Emoji de la categoría cuando hace de foto.
  emoji: { fontSize: 40 },
});
