import { memo, useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Plan } from '@/core';
import { useOpenPlan } from '@/features/plan/navigation/open-plan';
import { manropeFamily, Radii, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { Card } from '../Card';
import { PressableScale } from '../motion/PressableScale';
import { Text } from '../Text';
import { cardPrice, durationAndPlace, planAccessibilityLabel } from './plan-card-text';
import { PlanPhoto } from './PlanPhoto';

/** Ancho y alto de la tarjeta compacta (y `itemWidth` de su `Rail`). */
export const PLAN_COMPACT_CARD_WIDTH = 296;
export const PLAN_COMPACT_CARD_HEIGHT = 104;
const PHOTO_SIZE = 88;
/** Radio de la miniatura (el mockup usa 18, que en la escala de S2 es el de los campos). */
const PHOTO_RADIUS = 18;

const titleType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('800'), lineHeight: 19, letterSpacing: 0 };
const priceType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('800'), letterSpacing: 0 };

/**
 * Tarjeta compacta de «En pocas horas» (296 × 104): miniatura 88 a la izquierda y título (máx. 2
 * líneas), «{duración}, {lugar}» y precio. Botón con el resumen como nombre (`planAccessibilityLabel`)
 * que abre la ficha con `openPlan` desde la miniatura, .97 al presionar (carril).
 */
export const PlanCompactCard = memo(function PlanCompactCard({ plan }: { plan: Plan }) {
  const p = useTheme().palette;
  const open = useOpenPlan();
  const photoRef = useRef<ComponentRef<typeof View>>(null);
  const testID = `plan-compact-card-${plan.id}`;

  return (
    <PressableScale
      scale="rail"
      accessibilityRole="button"
      accessibilityLabel={planAccessibilityLabel(plan)}
      onPress={() => open(plan, photoRef)}
    >
      <Card testID={testID} style={styles.card}>
        <View ref={photoRef} collapsable={false} testID={`${testID}-photo`} style={styles.photo}>
          <PlanPhoto uri={plan.mainPhoto} category={plan.category} size="card" recyclingKey={plan.id} />
        </View>
        <View style={styles.text}>
          <Text numberOfLines={2} style={[titleType, { color: p.ink }]}>
            {plan.title}
          </Text>
          <Text height={null} numberOfLines={1} style={[TypeScale.caption, { color: p.muted }]}>
            {durationAndPlace(plan)}
          </Text>
          <Text height={null} numberOfLines={1} style={[priceType, { color: p.ink }]}>
            {cardPrice(plan.priceCop)}
          </Text>
        </View>
      </Card>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  // Con borde-caja, 104 − 2 × 8 − 2 deja 86 para una miniatura de 88: como en el mockup, sobresale 1
  // por lado dentro del relleno (centrada) y la tarjeta sigue midiendo 104.
  card: {
    width: PLAN_COMPACT_CARD_WIDTH,
    height: PLAN_COMPACT_CARD_HEIGHT,
    padding: 8,
    borderRadius: Radii.compactCard,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  photo: { width: PHOTO_SIZE, height: PHOTO_SIZE, borderRadius: PHOTO_RADIUS, overflow: 'hidden' },
  text: { flex: 1, minWidth: 0, gap: 4 },
});
