import { memo, useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Plan } from '@/core';
import { useOpenPlan } from '@/features/plan/navigation/open-plan';
import { Radii, TypeScale, useTheme } from '@/ui/theme';

import { Card } from '../Card';
import { PressableScale } from '../motion/PressableScale';
import { Text } from '../Text';
import { CompareToggle } from './CompareToggle';
import { RatingBadge, RntBadge } from './PhotoBadges';
import { cardPrice, placeAndDuration, planAccessibilityLabel } from './plan-card-text';
import { PlanPhoto } from './PlanPhoto';
import { PlanRating } from './PlanRating';

/** Ancho de la tarjeta ancha (y `itemWidth` de su `Rail`). */
export const PLAN_WIDE_CARD_WIDTH = 296;
const PADDING = 8;
/** La foto llena el ancho interior: 296 − 2 × 8 de relleno − 2 × 1 de borde = 278. */
const PHOTO_WIDTH = PLAN_WIDE_CARD_WIDTH - 2 * PADDING - 2;
const PHOTO_HEIGHT = 156;
/** Dos líneas de 21: todas las tarjetas del carril miden lo mismo aunque el título sea corto. */
const TITLE_HEIGHT = 42;

/**
 * Insignia sobre la foto: `verified` («Lo más reservado»: «Verificada RNT», y abajo lugar + puntaje)
 * o `rating` («Mejor calificados»: el puntaje, y abajo «{lugar}, {duración}»).
 */
export type PlanWideCardBadge = 'verified' | 'rating';

export interface PlanWideCardProps {
  plan: Plan;
  badge: PlanWideCardBadge;
  /** El plan está elegido para comparar. */
  isCompared?: boolean;
  /** Sin él no hay botón de comparar. Debe ser estable (`useCallback`) por el `memo`. */
  onToggleCompare?: ((plan: Plan) => void) | null;
  /** La tarjeta va sobre la sección teñida (`mint`): su borde es `mintBorder`. */
  onTint?: boolean;
}

/**
 * Tarjeta ancha (296, foto 278 × 156 dentro de una tarjeta blanca de radio 28). Toda la tarjeta es
 * un botón con el resumen como nombre (`planAccessibilityLabel`, con «verificada RNT» si muestra la
 * insignia; `openPlan` desde su foto, .97 al presionar); el botón de comparar va
 * superpuesto arriba a la derecha como HERMANO, no adentro (ver `CompareToggle`), y no se achica con
 * la tarjeta (como en el mockup).
 */
export const PlanWideCard = memo(function PlanWideCard({ plan, badge, isCompared = false, onToggleCompare, onTint = false }: PlanWideCardProps) {
  const p = useTheme().palette;
  const open = useOpenPlan();
  const photoRef = useRef<ComponentRef<typeof View>>(null);
  const testID = `plan-wide-card-${plan.id}`;
  const showsRnt = badge === 'verified' && plan.agency?.isVerified === true;

  return (
    <View style={styles.wrapper}>
      <PressableScale
        scale="rail"
        accessibilityRole="button"
        accessibilityLabel={planAccessibilityLabel(plan, { rntBadge: showsRnt })}
        onPress={() => open(plan, photoRef)}
      >
        <Card testID={testID} style={[styles.card, onTint ? { borderColor: p.mintBorder } : null]}>
          <View ref={photoRef} collapsable={false} testID={`${testID}-photo`} style={styles.photo}>
            <PlanPhoto uri={plan.mainPhoto} category={plan.category} recyclingKey={plan.id} />
            {badge === 'rating' ? (
              <RatingBadge plan={plan} style={styles.badge} />
            ) : showsRnt ? (
              <RntBadge style={styles.badge} />
            ) : null}
          </View>
          <View style={styles.text}>
            <Text numberOfLines={2} style={[TypeScale.cardTitle, styles.title, { color: p.ink }]}>
              {plan.title}
            </Text>
            <View style={styles.footer}>
              {badge === 'verified' ? (
                <View style={styles.meta}>
                  <Text height={null} numberOfLines={1} style={[TypeScale.meta, styles.shrink, { color: p.muted }]}>
                    {plan.destination}
                  </Text>
                  <PlanRating plan={plan} />
                </View>
              ) : (
                <Text height={null} numberOfLines={1} style={[TypeScale.meta, styles.shrink, { color: p.muted }]}>
                  {placeAndDuration(plan)}
                </Text>
              )}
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
  wrapper: { width: PLAN_WIDE_CARD_WIDTH },
  card: { width: PLAN_WIDE_CARD_WIDTH, padding: PADDING, gap: 10 },
  photo: { width: PHOTO_WIDTH, height: PHOTO_HEIGHT, borderRadius: Radii.photo, overflow: 'hidden' },
  badge: { position: 'absolute', top: 10, left: 10 },
  text: { gap: 6, paddingHorizontal: 8, paddingBottom: 6 },
  title: { height: TITLE_HEIGHT },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  // Relleno 8 + 8 dentro de la foto (`top: 16px; right: 16px` del mockup).
  compare: { position: 'absolute', top: 16, right: 16 },
});
