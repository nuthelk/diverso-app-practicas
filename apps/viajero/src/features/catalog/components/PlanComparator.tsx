import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Plan } from '@/core';
import { openPlan } from '@/features/plan/navigation/open-plan';
import { Card, StatusMessage, Stepper, Text } from '@/ui/components';
import { manropeFamily, tracking, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { useComparisonViewModel } from '../view-models/useComparatorViewModel';
import { ComparisonTable } from './ComparisonTable';

/** 16 a cada lado: el ancho de la comparación sale de la ventana (sin medir el layout). */
const SIDE_PADDING = 32;
/** Aire bajo los botones «Ver plan» (el `padding-bottom: 32px` del mockup), más la zona segura. */
const BOTTOM_PADDING = 32;

const titleType: TypeStyle = { fontSize: 21, fontFamily: manropeFamily('800'), lineHeight: 27, letterSpacing: tracking(-0.01, 21) };
const subtitleType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), letterSpacing: 0 };

/**
 * El comparador ya con sus planes (`FinalComparar`, T11): con menos de 2 avisa que no hay qué
 * comparar; si no, «Elige con toda la información», «¿Cuántos viajan?» (2 por defecto, de 1 al
 * mínimo de cupos de los planes) y la comparación: cabeceras con foto y «Mejor precio», las filas con
 * el «Total para N personas» y un «Ver plan» por plan, que abre la ficha sin origen (entra con la
 * animación por defecto, T10). El estado vive en `useComparisonViewModel` (MVVM).
 */
export function PlanComparator({ plans }: { plans: readonly Plan[] }) {
  const p = useTheme().palette;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const vm = useComparisonViewModel({ plans });

  if (plans.length < 2) {
    return (
      <StatusMessage
        icon="compare"
        title="Nada para comparar"
        message="Selecciona dos o tres planes en el catálogo con el ícono de comparar."
      />
    );
  }
  return (
    <ScrollView
      testID="comparator-scroll"
      contentContainerStyle={[styles.content, { paddingBottom: BOTTOM_PADDING + insets.bottom }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.titles}>
        <Text height={null} accessibilityRole="header" style={[titleType, { color: p.ink }]}>
          Elige con toda la información
        </Text>
        <Text height={null} style={[subtitleType, { color: p.muted }]}>
          Precio final por persona, sin cargos ocultos.
        </Text>
      </View>
      <Card testID="travelers-card" variant="inner" style={styles.travelers}>
        <Text height={null} style={[TypeScale.label, styles.shrink, { color: p.ink }]}>
          ¿Cuántos viajan?
        </Text>
        <Stepper value={vm.travelers} onChange={vm.setTravelers} max={vm.maxTravelers} />
      </Card>
      <ComparisonTable
        plans={plans}
        rows={vm.rows}
        isBestPrice={vm.isBestPrice}
        availableWidth={width - SIDE_PADDING}
        onOpenPlan={(plan) => openPlan(router, plan)}
      />
    </ScrollView>
  );
}

// Medidas del mockup (390 × 844): 4 arriba, 16 a los lados y 14 entre bloques.
const styles = StyleSheet.create({
  content: { paddingTop: 4, paddingHorizontal: 16, gap: 14 },
  titles: { gap: 2 },
  travelers: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 10,
    paddingRight: 10,
    paddingBottom: 10,
    paddingLeft: 16,
  },
  shrink: { flexShrink: 1 },
});
