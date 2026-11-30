import { memo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { ExperienceCategory, LABEL_EXPERIENCE_CATEGORY, valuesOf } from '@/core';
import { Chip, type ChipSize } from '@/ui/components';

const ALL_CATEGORIES = valuesOf(ExperienceCategory);

export interface CategoryChipsProps {
  /** La categoría elegida; null = «Todos». */
  selected: ExperienceCategory | null;
  /** Tocar un chip: la categoría, o null con «Todos». Estable (`memo`). */
  onSelect: (category: ExperienceCategory | null) => void;
  /** Las que se ofrecen (por defecto las 6, en el orden de `ExperienceCategory`). */
  categories?: readonly ExperienceCategory[];
  size?: ChipSize;
}

/** Espacio entre chips: 12 en Explorar (`FinalExplorar`), 8 en las listas (`FinalPlanesAgencia`). */
const GAPS: Record<ChipSize, number> = { regular: 12, small: 8 };

/**
 * Fila de chips «Todos» + categorías (`FinalExplorar`: 40 de alto, 12 entre chips y 16 a los lados,
 * con scroll horizontal; en las listas de planes, 38 y 8). El elegido se invierte y anuncia `selected`.
 */
export const CategoryChips = memo(function CategoryChips({
  selected,
  onSelect,
  categories = ALL_CATEGORIES,
  size = 'regular',
}: CategoryChipsProps) {
  return (
    <ScrollView
      testID="category-chips"
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.row, { gap: GAPS[size] }]}
    >
      <Chip label="Todos" size={size} selected={selected === null} onPress={() => onSelect(null)} />
      {categories.map((c) => (
        <Chip key={c} label={LABEL_EXPERIENCE_CATEGORY[c]} size={size} selected={selected === c} onPress={() => onSelect(c)} />
      ))}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, paddingTop: 2, paddingBottom: 4 },
});
