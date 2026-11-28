import { memo, useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Plan, PlanDate } from '@/core';
import { useOpenPlan } from '@/features/plan/open-plan';
import { Radii, TypeScale, useTheme } from '@/ui/theme';

import { Card } from '../Card';
import { PressableScale } from '../motion/PressableScale';
import { Text } from '../Text';
import { CompareToggle } from './CompareToggle';
import { SpotsBadge } from './PhotoBadges';
import { cardPrice, departureSpotsLabel, placeAndDuration, planAccessibilityLabel } from './plan-card-text';
import { PlanPhoto } from './PlanPhoto';
import { PlanRating } from './PlanRating';
import type { PlanCardVariant } from './PlanRailCard';

const PHOTO_HEIGHT = 168;

export interface PlanListCardProps {
  plan: Plan;
  /** `catalog` (resultados de Explorar, `/planes/[seccion]`): «{lugar}, {duración}»; `agency`: solo la duración. */
  variant?: PlanCardVariant;
  /** La salida de la insignia («dom, 29 nov: 22 cupos»); por defecto la próxima reservable. */
  departure?: PlanDate;
  /** El plan está elegido para comparar. */
  isCompared?: boolean;
  /**
   * Sin él no hay botón de comparar (la lista de una agencia, como el mockup). Con él, el mismo botón
   * de la tarjeta ancha: los resultados de Explorar no pierden el comparador. Estable por el `memo`.
   */
  onToggleCompare?: ((plan: Plan) => void) | null;
}

/**
 * Tarjeta de lista (`FinalPlanesAgencia`): ancho completo, foto de 168 con la próxima salida y sus
 * cupos, título, «{lugar}, {duración}» + puntaje y precio. Botón con el resumen como nombre
 * (`planAccessibilityLabel`, con la salida y sus cupos) que abre la ficha con `openPlan` desde su
 * foto, .985 al presionar (lista); el botón de comparar, si va, es HERMANO superpuesto.
 */
export const PlanListCard = memo(function PlanListCard({
  plan,
  variant = 'catalog',
  departure,
  isCompared = false,
  onToggleCompare,
}: PlanListCardProps) {
  const p = useTheme().palette;
  const open = useOpenPlan();
  const photoRef = useRef<ComponentRef<typeof View>>(null);
  const testID = `plan-list-card-${plan.id}`;
  const spotsDate = departure ?? plan.availableDates[0];
  const spots = spotsDate ? departureSpotsLabel(spotsDate) : null;

  return (
    <View>
      <PressableScale
        scale="list"
        accessibilityRole="button"
        accessibilityLabel={planAccessibilityLabel(plan, { spots })}
        onPress={() => open(plan.id, photoRef, plan.mainPhoto)}
      >
        <Card testID={testID} variant="list" style={styles.card}>
          <View ref={photoRef} collapsable={false} testID={`${testID}-photo`} style={styles.photo}>
            <PlanPhoto uri={plan.mainPhoto} category={plan.category} recyclingKey={plan.id} />
            {spots !== null ? <SpotsBadge label={spots} style={styles.spots} /> : null}
          </View>
          <View style={styles.text}>
            <Text style={[TypeScale.cardTitle, { color: p.ink }]}>{plan.title}</Text>
            <View style={styles.footer}>
              <View style={styles.meta}>
                <Text height={null} numberOfLines={1} style={[TypeScale.meta, styles.shrink, { color: p.muted }]}>
                  {variant === 'catalog' ? placeAndDuration(plan) : plan.durationText}
                </Text>
                <PlanRating plan={plan} variant="list" />
              </View>
              <Text height={null} numberOfLines={1} style={[TypeScale.subtitle, { color: p.ink }]}>
                {cardPrice(plan.priceCop)}
              </Text>
            </View>
          </View>
        </Card>
      </PressableScale>
      {onToggleCompare ? (
        <CompareToggle planTitle={plan.title} selected={isCompared} onPress={() => onToggleCompare(plan)} style={styles.compare} />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { padding: 8 },
  photo: { height: PHOTO_HEIGHT, borderRadius: Radii.photo, overflow: 'hidden' },
  spots: { position: 'absolute', left: 10, bottom: 10 },
  text: { gap: 6, paddingTop: 12, paddingHorizontal: 8, paddingBottom: 6 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  // Como en la tarjeta ancha: 8 de relleno + 8 dentro de la foto.
  compare: { position: 'absolute', top: 16, right: 16 },
});
