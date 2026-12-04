import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { cardPhotoUrl, EMOJI_EXPERIENCE_CATEGORY, type ExperienceCategory } from '@/core';
import { useTheme } from '@/ui/theme';

import { Text } from '../Text';
import { usePlanPhotoSource, type PlanPhotoSize } from './plan-photo-source';

export interface PlanPhotoProps {
  /** La foto real del plan (`plan.mainPhoto`, la principal); null si no tiene. */
  uri: string | null;
  /** Para el emoji de reemplazo. */
  category: ExperienceCategory;
  /**
   * Qué copia baja ([PlanPhotoSize]): `card`, la liviana de 640 px, en marcos de hasta ~240 de ancho;
   * `full` (por defecto), la principal, en fotos a lo ancho.
   */
  size?: PlanPhotoSize;
  /**
   * Con `full`: mientras llega la principal, la copia liviana (la que ya bajó la tarjeta) en vez de un
   * cuadro vacío. Para la foto que crece desde la tarjeta al abrir la ficha: la tarjeta ya no deja
   * bajada la principal.
   */
  cardPlaceholder?: boolean;
  /** Clave de reciclaje de expo-image en listas (el id del plan). */
  recyclingKey?: string;
  /** expo-image ya dibujó la foto (`onDisplay`; no se llama con el emoji de reemplazo). */
  onDisplay?: () => void;
}

/**
 * Foto de un plan que llena su marco (el marco pone medidas, radio y `overflow: hidden`). Sin foto,
 * o si no carga, el emoji de la categoría sobre menta (lo de la tarjeta vieja, con la paleta nueva).
 * Con `size="card"` baja la copia liviana y, si no carga, la principal antes del emoji
 * (`usePlanPhotoSource`). El fallo se recuerda por URL: si el marco recibe otra foto, se vuelve a intentar.
 */
export function PlanPhoto({ uri, category, size = 'full', cardPlaceholder = false, recyclingKey, onDisplay }: PlanPhotoProps) {
  const p = useTheme().palette;
  const { source, onError } = usePlanPhotoSource(uri, size);
  if (source === null) {
    return (
      <View testID="plan-photo-fallback" style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: p.mint }]}>
        <Text accessible={false} importantForAccessibility="no" accessibilityElementsHidden height={null} style={styles.emoji}>
          {EMOJI_EXPERIENCE_CATEGORY[category]}
        </Text>
      </View>
    );
  }
  // Solo con `full`: con `card` la copia ya es la foto (o es la que acaba de fallar).
  const placeholder = cardPlaceholder && size === 'full' ? cardPhotoUrl(source) : source;
  return (
    <Image
      testID="plan-photo-image"
      source={{ uri: source }}
      // La copia se recorta como la foto (por defecto expo-image la achica sin llenar el marco).
      placeholder={placeholder === source ? undefined : { uri: placeholder }}
      placeholderContentFit="cover"
      contentFit="cover"
      // Carriles y listas a 120 Hz: conserva el bitmap anterior entre cargas.
      recyclingKey={recyclingKey}
      style={StyleSheet.absoluteFill}
      onError={onError}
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
