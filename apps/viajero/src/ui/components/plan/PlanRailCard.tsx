import { memo, useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Plan, PlanDate } from '@/core';
import { useOpenPlan } from '@/features/plan/navigation/open-plan';
import { manropeFamily, Radii, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { PressableScale } from '../motion/PressableScale';
import { Text } from '../Text';
import { SpotsBadge } from './PhotoBadges';
import { cardPrice, placeAndDuration, planAccessibilityLabel, spotsLabel } from './plan-card-text';
import { PlanPhoto } from './PlanPhoto';
import { PlanRating } from './PlanRating';

/** Ancho de la tarjeta de carril (y `itemWidth` de su `Rail`). */
export const PLAN_RAIL_CARD_WIDTH = 220;
/** Alto de la foto en «Para este fin de semana» (`FinalExplorar`). */
export const PLAN_RAIL_PHOTO_HEIGHT = 260;
/** Alto de la foto en el carril de la página de una agencia (`FinalAgencia`). */
export const AGENCY_RAIL_PHOTO_HEIGHT = 240;
/**
 * Dos líneas de 21 (como en `PlanWideCard`): en un carril todos los precios quedan a la misma altura
 * aunque un título ocupe una sola línea. La maqueta no lo fija porque sus títulos de ejemplo eran cortos.
 */
const TITLE_HEIGHT = 42;

/**
 * Dónde va la tarjeta (de carril o de lista):
 * - `catalog` (Explorar y sus listas): insignia de cupos y «{lugar}, {duración}».
 * - `agency` (página y planes de una agencia): solo la duración (todos salen de la misma agencia);
 *   en el carril, además, la foto mide 240 y no lleva insignia.
 */
export type PlanCardVariant = 'catalog' | 'agency';

export interface PlanRailCardProps {
  plan: Plan;
  variant?: PlanCardVariant;
  /**
   * La salida cuyos cupos muestra la insignia: en «Para este fin de semana», la del fin de semana.
   * Por defecto la próxima reservable (con cupos y sin salir).
   */
  departure?: PlanDate;
}

const priceType: TypeStyle = { fontSize: 16, fontFamily: manropeFamily('800'), letterSpacing: 0 };

/**
 * Tarjeta de carril (220): foto vertical sin marco y debajo título, lugar, precio y puntaje. Toda la
 * tarjeta es un botón (nombre accesible con el resumen, `planAccessibilityLabel`) que abre la ficha
 * con `openPlan` desde su foto; se achica a .97 al presionar (carril).
 *
 * `memo`: en los carriles las props son estables (el plan y la salida) y la vista de Explorar no
 * siempre pasa por React Compiler; así una tecla en el buscador no re-pinta cada tarjeta.
 */
export const PlanRailCard = memo(function PlanRailCard({ plan, variant = 'catalog', departure }: PlanRailCardProps) {
  const p = useTheme().palette;
  const open = useOpenPlan();
  const photoRef = useRef<ComponentRef<typeof View>>(null);
  const testID = `plan-rail-card-${plan.id}`;
  const isCatalog = variant === 'catalog';
  const spotsDate = isCatalog ? (departure ?? plan.availableDates[0]) : undefined;
  const spots = spotsDate ? spotsLabel(spotsDate.availableSpots) : null;

  return (
    <PressableScale
      scale="rail"
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={planAccessibilityLabel(plan, { spots })}
      onPress={() => open(plan, photoRef)}
      style={styles.card}
    >
      <View
        ref={photoRef}
        collapsable={false}
        testID={`${testID}-photo`}
        style={[styles.photo, { height: isCatalog ? PLAN_RAIL_PHOTO_HEIGHT : AGENCY_RAIL_PHOTO_HEIGHT }]}
      >
        <PlanPhoto uri={plan.mainPhoto} category={plan.category} size="card" recyclingKey={plan.id} />
        {spots !== null ? <SpotsBadge label={spots} style={styles.spots} /> : null}
      </View>
      <View style={styles.text}>
        <Text numberOfLines={2} style={[TypeScale.cardTitle, styles.title, { color: p.ink }]}>
          {plan.title}
        </Text>
        <Text height={null} numberOfLines={1} style={[TypeScale.meta, { color: p.muted }]}>
          {isCatalog ? placeAndDuration(plan) : plan.durationText}
        </Text>
        <View style={styles.footer}>
          <Text height={null} numberOfLines={1} style={[priceType, styles.price, { color: p.ink }]}>
            {cardPrice(plan.priceCop)}
          </Text>
          <PlanRating plan={plan} variant="rail" />
        </View>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: { width: PLAN_RAIL_CARD_WIDTH, gap: 10 },
  photo: { width: PLAN_RAIL_CARD_WIDTH, borderRadius: Radii.railPhoto, overflow: 'hidden' },
  spots: { position: 'absolute', left: 10, bottom: 10 },
  text: { gap: 4, paddingHorizontal: 2 },
  title: { height: TITLE_HEIGHT },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  price: { flexShrink: 1 },
});
