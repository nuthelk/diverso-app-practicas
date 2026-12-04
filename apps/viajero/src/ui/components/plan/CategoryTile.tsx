import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { LABEL_EXPERIENCE_CATEGORY, type ExperienceCategory } from '@/core';
import { manropeFamily, Radii, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { PressableScale } from '../motion/PressableScale';
import { Text } from '../Text';
import { ON_PHOTO } from './PhotoBadges';
import { PlanPhoto } from './PlanPhoto';

/** Medidas del mosaico (y `itemWidth` de su `Rail`). */
export const CATEGORY_TILE_WIDTH = 140;
export const CATEGORY_TILE_HEIGHT = 100;

const labelType: TypeStyle = { ...TypeScale.label, fontFamily: manropeFamily('800') };

/**
 * Velo para leer la etiqueta: de transparente al 30 % a `photoBadge` abajo (el `rgba(16,38,29,.72)`
 * del mockup, igual en los dos modos). `backgroundImage` de RN 0.88, sin dependencias (D-d).
 */
export function categoryScrim(photoBadge: string): string {
  return `linear-gradient(180deg, rgba(16, 38, 29, 0) 30%, ${photoBadge} 100%)`;
}

export interface CategoryTileProps {
  category: ExperienceCategory;
  /** La foto del plan mejor calificado de la categoría (T6); null = el emoji. */
  photo: string | null;
  /** Tocarlo elige el chip de la categoría (Explorar pasa a resultados). */
  onPress: (category: ExperienceCategory) => void;
}

/**
 * Mosaico de «Explora por categoría» (140 × 100, radio 20): foto, velo degradado y el nombre en
 * blanco 15/800 abajo a la izquierda. Es un botón con el nombre de la categoría; .97 al presionar.
 */
export const CategoryTile = memo(function CategoryTile({ category, photo, onPress }: CategoryTileProps) {
  const p = useTheme().palette;
  const label = LABEL_EXPERIENCE_CATEGORY[category];
  return (
    <PressableScale
      scale="rail"
      testID={`category-tile-${category}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => onPress(category)}
      style={styles.tile}
    >
      <PlanPhoto uri={photo} category={category} size="card" />
      <View testID="category-tile-scrim" style={[StyleSheet.absoluteFill, styles.noTouch, { backgroundImage: categoryScrim(p.photoBadge) }]} />
      <Text height={null} numberOfLines={1} style={[labelType, styles.label]}>
        {label}
      </Text>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  tile: { width: CATEGORY_TILE_WIDTH, height: CATEGORY_TILE_HEIGHT, borderRadius: Radii.photo, overflow: 'hidden' },
  noTouch: { pointerEvents: 'none' },
  label: { position: 'absolute', left: 12, right: 12, bottom: 10, color: ON_PHOTO },
});
