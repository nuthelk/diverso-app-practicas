import { StyleSheet, View } from 'react-native';

import { formatCOP, formatShortDate } from '@/core';
import { IconButton, Text } from '@/ui/components';
import { pillRadius, TypeScale, useTheme } from '@/ui/theme';

const HEIGHT = 36;

export interface ActiveFiltersModel {
  destination: string | null;
  maxPrice: number | null;
  date: Date | null;
  setDestination: (destination: string | null) => unknown;
  setMaxPrice: (maxPrice: number | null) => unknown;
  setDate: (date: Date | null) => unknown;
}

/**
 * Los filtros de la hoja que están activos (destino, fecha, «Hasta $ 450.000»), cada uno en una
 * píldora con su ✕ («Quitar filtro: …») que lo quita con una consulta. El mockup no los dibuja (es el
 * estado sin filtros): se conservan de la versión anterior con la forma de los chips Niebla.
 */
export function ActiveFilterChips({ vm }: { vm: ActiveFiltersModel }) {
  const filters: { label: string; remove: () => void }[] = [];
  if (vm.destination !== null) filters.push({ label: vm.destination, remove: () => void vm.setDestination(null) });
  if (vm.date !== null) filters.push({ label: formatShortDate(vm.date), remove: () => void vm.setDate(null) });
  if (vm.maxPrice !== null) filters.push({ label: `Hasta ${formatCOP(vm.maxPrice)}`, remove: () => void vm.setMaxPrice(null) });
  if (filters.length === 0) return null;
  return (
    <View testID="active-filters" style={styles.row}>
      {filters.map((f) => (
        <ActiveFilterChip key={f.label} label={f.label} onRemove={f.remove} />
      ))}
    </View>
  );
}

function ActiveFilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const p = useTheme().palette;
  return (
    <View testID="active-filter-chip" style={[styles.chip, { backgroundColor: p.mint }]}>
      <Text height={null} numberOfLines={1} style={[TypeScale.chip, styles.label, { color: p.onMint }]}>
        {label}
      </Text>
      <IconButton
        variant="plain"
        icon="x"
        size={32}
        iconSize={16}
        iconColor={p.onMint}
        accessibilityLabel={`Quitar filtro: ${label}`}
        onPress={onRemove}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { height: HEIGHT, borderRadius: pillRadius(HEIGHT), flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 2 },
  label: { flexShrink: 1 },
});
