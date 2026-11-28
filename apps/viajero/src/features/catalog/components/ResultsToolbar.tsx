import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/ui/components';
import { manropeFamily, useTheme, type TypeStyle } from '@/ui/theme';

/** «1 plan», «3 planes». */
export function planCountLabel(count: number): string {
  return count === 1 ? '1 plan' : `${count} planes`;
}

const countType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('700'), letterSpacing: 0 };

/**
 * Cantidad de resultados a la izquierda y el orden a la derecha: un botón de texto de la marca con
 * las flechas que pasa al siguiente orden en cada toque (`onCycleSort`). [sortLabel] es el nombre
 * del orden actual (`SORT_LABELS` en Explorar; el de la lista en `/planes/…`). Para el lector:
 * «Orden: Mejor calificados».
 */
export function ResultsToolbar({ count, sortLabel: label, onCycleSort }: { count: number; sortLabel: string; onCycleSort: () => void }) {
  const p = useTheme().palette;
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
