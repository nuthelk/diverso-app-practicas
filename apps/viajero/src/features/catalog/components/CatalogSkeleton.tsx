import { StyleSheet, View } from 'react-native';

import { Card, Skeleton } from '@/ui/components';
import { PLAN_RAIL_CARD_WIDTH, PLAN_RAIL_PHOTO_HEIGHT } from '@/ui/components/plan';
import { Radii } from '@/ui/theme';

import type { CatalogMode } from '../view-models/useCatalogViewModel';

/**
 * Marcadores mientras carga Explorar, con la forma de lo que viene: en secciones, dos títulos con su
 * carril de tarjetas 220 × 260; en resultados, tres tarjetas de lista (foto 168 y dos líneas).
 * Decorativo: el lector de pantalla no lo recorre.
 */
export function CatalogSkeleton({ mode }: { mode: CatalogMode }) {
  return (
    <View
      testID="catalog-skeleton"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={mode === 'sections' ? styles.sections : styles.results}
    >
      {mode === 'sections'
        ? [0, 1].map((i) => (
            <View key={i} style={styles.section}>
              <View style={styles.header}>
                <Skeleton width={190} height={20} radius={8} />
                <Skeleton width={150} height={13} radius={6} />
              </View>
              <View style={styles.rail}>
                {[0, 1].map((j) => (
                  <View key={j} style={styles.railCard}>
                    <Skeleton height={PLAN_RAIL_PHOTO_HEIGHT} radius={Radii.railPhoto} />
                    <Skeleton width={170} height={16} radius={6} />
                    <Skeleton width={120} height={13} radius={6} />
                  </View>
                ))}
              </View>
            </View>
          ))
        : [0, 1, 2].map((i) => (
            <Card key={i} variant="list" style={styles.listCard}>
              <Skeleton height={168} radius={Radii.photo} />
              <View style={styles.lines}>
                <Skeleton width={220} height={16} radius={6} />
                <Skeleton width={150} height={13} radius={6} />
              </View>
            </Card>
          ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: 26 },
  section: { gap: 12 },
  header: { gap: 6, paddingHorizontal: 16 },
  // Como el carril: 16 a la izquierda, 12 entre tarjetas; la segunda se corta en el borde.
  rail: { flexDirection: 'row', gap: 12, paddingLeft: 16, overflow: 'hidden' },
  railCard: { width: PLAN_RAIL_CARD_WIDTH, gap: 10 },
  results: { gap: 14, paddingHorizontal: 16 },
  listCard: { padding: 8 },
  lines: { gap: 8, paddingTop: 12, paddingHorizontal: 8, paddingBottom: 6 },
});
