import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Plan } from '@/core';
import { Appear } from '@/ui/components/motion';
import { PlanListCard, type PlanCardVariant } from '@/ui/components/plan';

import type { SectionEntry } from '../model/catalog-sections';
import { Grid } from './Grid';

/** Solo entran escalonadas las primeras (las que se ven al llegar); las de abajo ya están. */
const STAGGERED = 6;

export interface PlanCardListProps {
  /** Los planes en el orden en que se muestran, cada uno con la salida de su insignia (si la trae). */
  entries: readonly SectionEntry[];
  /** `catalog` «{lugar}, {duración}»; `agency`, solo la duración. */
  variant?: PlanCardVariant;
  compareIds?: readonly string[];
  /** Sin él no hay botón de comparar. Estable (`useCallback`): las tarjetas son `memo`. */
  onToggleCompare?: (plan: Plan) => void;
  /** Ancho útil en pantallas anchas (> 640): la lista va en columnas; null = una columna. */
  gridWidth: number | null;
  /** Otra clave = otra lista: vuelve a entrar escalonada (cambió la consulta o el orden). */
  animationKey: string;
}

/**
 * Lista de `PlanListCard` (`FinalPlanesAgencia`): 14 entre tarjetas, las primeras escalonadas al
 * llegar (420 ms, 12 px, 60 ms por ítem) y de nuevo cuando cambia [animationKey]. La usan los
 * resultados de Explorar y las listas `/planes/[seccion]` y `/agencia/[id]/planes`.
 */
export const PlanCardList = memo(function PlanCardList({
  entries,
  variant,
  compareIds,
  onToggleCompare,
  gridWidth,
  animationKey,
}: PlanCardListProps) {
  const item = ({ plan, departure }: SectionEntry, index: number) => {
    const testID = `plan-list-item-${plan.id}`;
    const card = (
      <PlanListCard
        plan={plan}
        variant={variant}
        departure={departure}
        isCompared={compareIds?.includes(plan.id) ?? false}
        onToggleCompare={onToggleCompare}
      />
    );
    return index < STAGGERED ? (
      <Appear key={plan.id} testID={testID} entrance="list" index={index}>
        {card}
      </Appear>
    ) : (
      <View key={plan.id} testID={testID}>
        {card}
      </View>
    );
  };
  return (
    <View key={animationKey} testID="plan-card-list" style={styles.list}>
      {gridWidth !== null ? (
        <Grid items={entries} usableWidth={gridWidth} keyOf={(e) => e.plan.id} render={item} />
      ) : (
        entries.map(item)
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  list: { gap: 14, paddingTop: 2 },
});
