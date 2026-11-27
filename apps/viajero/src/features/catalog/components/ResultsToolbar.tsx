import { StyleSheet, View } from 'react-native';

import type { CatalogSort } from '@/core';
import { Button, Text } from '@/ui/components';
import { manropeFamily, useTheme, type TypeStyle } from '@/ui/theme';

/** Nombre de cada orden en el botón (`FinalPlanesAgencia`). */
export const SORT_LABELS: Record<CatalogSort, string> = {
  rating: 'Mejor calificados',
  priceAsc: 'Menor precio',
  priceDesc: 'Mayor precio',
  newest: 'Más recientes',
};

/** «1 plan», «3 planes». */
export function planCountLabel(count: number): string {
  return count === 1 ? '1 plan' : `${count} planes`;
}

const countType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('700'), letterSpacing: 0 };

/**
 * Cantidad de resultados a la izquierda y el orden a la derecha: un botón de texto de la marca con
 * las flechas que pasa al siguiente orden en cada toque (`onCycleSort`). Para el lector: «Orden:
 * Mejor calificados».
 */
export function ResultsToolbar({ count, sort, onCycleSort }: { count: number; sort: CatalogSort; onCycleSort: () => void }) {
  const p = useTheme().palette;
  const label = SORT_LABELS[sort];
  return (
    <View style={styles.row}>
      <Text height={null} accessibilityLiveRegion="polite" style={[countType, { color: p.muted }]}>
        {planCountLabel(count)}
      </Text>
      <Button variant="text" size="small" icon="sort" label={label} accessibilityLabel={`Orden: ${label}`} onPress={onCycleSort} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
