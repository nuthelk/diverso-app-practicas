import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CatalogSort, Plan } from '@/core';
import { StatusMessage } from '@/ui/components';

import { SORT_LABELS } from '../model/plan-filters';
import { PlanCardList } from './PlanCardList';
import { ResultsToolbar } from './ResultsToolbar';

export interface CatalogResultsProps {
  plans: readonly Plan[];
  compareIds: readonly string[];
  /** Estable (`useCallback` del view model): las tarjetas son `memo`. */
  onToggleCompare: (plan: Plan) => void;
  sort: CatalogSort;
  onCycleSort: () => void;
  /** Ancho útil en pantallas anchas (> 640): la lista va en columnas; null = una columna. */
  gridWidth: number | null;
}

/**
 * Modo resultados de Explorar: cantidad + orden cíclico y los planes en `PlanCardList` (con
 * comparar), escalonados al llegar (420 ms, 12 px, 60 ms por ítem, como `FinalPlanesAgencia`); la
 * lista se re-escalona cuando cambian sus planes o su orden. Sin planes, «Sin resultados».
 *
 * `memo` con props estables del view model: escribir en el buscador no vuelve a pintar la lista.
 */
export const CatalogResults = memo(function CatalogResults({
  plans,
  compareIds,
  onToggleCompare,
  sort,
  onCycleSort,
  gridWidth,
}: CatalogResultsProps) {
  if (plans.length === 0) {
    return (
      <View testID="results">
        <StatusMessage icon="search" title="Sin resultados" message="Prueba con otro destino o quita algunos filtros." />
      </View>
    );
  }
  return (
    <View testID="results" style={styles.results}>
      <ResultsToolbar count={plans.length} sortLabel={SORT_LABELS[sort]} onCycleSort={onCycleSort} />
      <PlanCardList
        entries={plans.map((plan) => ({ plan }))}
        compareIds={compareIds}
        onToggleCompare={onToggleCompare}
        gridWidth={gridWidth}
        animationKey={`${sort}:${plans.map((p) => p.id).join(',')}`}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  results: { paddingHorizontal: 16, gap: 8 },
});
