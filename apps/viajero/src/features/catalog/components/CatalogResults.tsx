import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CatalogSort, Plan } from '@/core';
import { StatusMessage } from '@/ui/components';
import { Appear } from '@/ui/components/motion';
import { PlanListCard } from '@/ui/components/plan';

import { SORT_LABELS } from '../plan-filters';
import { Grid } from './Grid';
import { ResultsToolbar } from './ResultsToolbar';

/** Solo entran escalonadas las primeras (las que se ven al llegar); las de abajo ya están. */
const STAGGERED = 6;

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
 * Modo resultados de Explorar: cantidad + orden cíclico y los planes en `PlanListCard` (con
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
  const card = (plan: Plan, index: number) => {
    const content = <PlanListCard plan={plan} isCompared={compareIds.includes(plan.id)} onToggleCompare={onToggleCompare} />;
    return index < STAGGERED ? (
      <Appear entrance="list" index={index}>
        {content}
      </Appear>
    ) : (
      content
    );
  };
  return (
    <View testID="results" style={styles.results}>
      <ResultsToolbar count={plans.length} sortLabel={SORT_LABELS[sort]} onCycleSort={onCycleSort} />
      {/* Otra clave = otra lista: vuelve a entrar escalonada (cambió la consulta o el orden). */}
      <View key={`${sort}:${plans.map((p) => p.id).join(',')}`} style={styles.list}>
        {gridWidth !== null ? (
          <Grid items={plans} usableWidth={gridWidth} keyOf={(p) => p.id} render={card} />
        ) : (
          plans.map((p, i) => <View key={p.id}>{card(p, i)}</View>)
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  results: { paddingHorizontal: 16, gap: 8 },
  list: { gap: 14, paddingTop: 2 },
});
