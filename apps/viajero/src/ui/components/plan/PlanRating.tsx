import { StyleSheet, View } from 'react-native';

import type { Plan } from '@/core';
import { manropeFamily, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { Icon } from '../Icon';
import { StatusPill } from '../StatusPill';
import { Text } from '../Text';
import { ratingLabel } from './plan-card-text';

/**
 * Dónde va el puntaje (cada mockup lo dibuja apenas distinto): `card` la tarjeta ancha (estrella 13,
 * 13/700), `rail` el carril (estrella 14, 13/700, separación 4) y `list` la tarjeta de lista
 * (estrella 13, 13/800).
 */
export type PlanRatingVariant = 'card' | 'rail' | 'list';

const variants: Record<PlanRatingVariant, { star: number; gap: number; type: TypeStyle }> = {
  card: { star: 13, gap: 3, type: { ...TypeScale.meta, fontFamily: manropeFamily('700') } },
  rail: { star: 14, gap: 4, type: { ...TypeScale.meta, fontFamily: manropeFamily('700') } },
  list: { star: 13, gap: 3, type: { ...TypeScale.meta, fontFamily: manropeFamily('800') } },
};

/** «Nueva»: lo que aún no tiene reseñas (un 0.0 sería engañoso). El mockup no lo dibuja: píldora menta. */
export const NEW_PLAN_LABEL = 'Nueva';

export function NewPlanBadge() {
  return <StatusPill testID="new-plan-badge" tone="available" size="small" label={NEW_PLAN_LABEL} />;
}

/** Puntaje de una tarjeta: ★ de la marca + «4.5 (6)» en `ink`, o «Nueva» sin reseñas. */
export function PlanRating({
  plan,
  variant = 'card',
}: {
  plan: Pick<Plan, 'isNew' | 'averageRating' | 'reviewsCount'>;
  variant?: PlanRatingVariant;
}) {
  const p = useTheme().palette;
  const label = ratingLabel(plan);
  if (label === null) return <NewPlanBadge />;
  const { star, gap, type } = variants[variant];
  return (
    <View style={[styles.row, { gap }]}>
      <Icon name="star" size={star} color={p.brand} />
      <Text height={null} numberOfLines={1} style={[type, { color: p.ink }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
});
