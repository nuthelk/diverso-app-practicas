import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Plan } from '@/core';
import { manropeFamily, pillRadius, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { Icon } from '../Icon';
import { Text } from '../Text';
import { ratingLabel } from './plan-card-text';
import { NEW_PLAN_LABEL } from './PlanRating';

/** Alto de las insignias sobre foto (radio 14 = `Radii.badge`). */
export const PHOTO_BADGE_HEIGHT = 28;

/**
 * Texto sobre `photoBadge`: blanco en los dos modos, como la foto (que no cambia con el tema). La
 * paleta no tiene un token para esto porque `photoBadge` es igual en claro y en oscuro.
 */
export const ON_PHOTO = '#FFFFFF';

/**
 * Escudo de «Verificada RNT» sobre `photoBadge`: el verde claro en los dos modos (el `brand` de día no
 * se lee sobre la insignia oscura).
 */
export const VERIFIED_ON_PHOTO = '#4CC38A';

const strongCaption: TypeStyle = { ...TypeScale.caption, fontFamily: manropeFamily('800') };
const boldCaption: TypeStyle = { ...TypeScale.caption, fontFamily: manropeFamily('700') };

/**
 * Píldora de 28 sobre la foto. `light` es la blanca del mockup, que en oscuro pasa a `surface`
 * oscura (como los botones de vidrio: sobre la foto nada queda blanco brillante de noche); `dark` es
 * la translúcida `photoBadge`.
 */
function PhotoPill({
  tone,
  gap,
  children,
  style,
  testID,
}: {
  tone: 'light' | 'dark';
  gap?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const p = useTheme().palette;
  return (
    <View
      testID={testID}
      style={[styles.pill, { gap, backgroundColor: tone === 'light' ? p.surface : p.photoBadge }, style]}
    >
      {children}
    </View>
  );
}

/** «22 cupos» o «dom, 29 nov: 22 cupos» (abajo a la izquierda de la foto). */
export function SpotsBadge({ label, style }: { label: string; style?: StyleProp<ViewStyle> }) {
  const p = useTheme().palette;
  return (
    <PhotoPill testID="spots-badge" tone="light" style={style}>
      <Text height={null} numberOfLines={1} style={[strongCaption, { color: p.ink }]}>
        {label}
      </Text>
    </PhotoPill>
  );
}

/** «Verificada RNT» con el escudo («Lo más reservado»). */
export function RntBadge({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <PhotoPill testID="rnt-badge" tone="dark" gap={5} style={style}>
      <Icon name="shield-check" size={14} color={VERIFIED_ON_PHOTO} />
      <Text height={null} numberOfLines={1} style={[boldCaption, { color: ON_PHOTO }]}>
        Verificada RNT
      </Text>
    </PhotoPill>
  );
}

/** Puntaje sobre la foto («Mejor calificados»): ★ + «5.0 (5)», o «Nueva» sin reseñas. */
export function RatingBadge({
  plan,
  style,
}: {
  plan: Pick<Plan, 'isNew' | 'averageRating' | 'reviewsCount'>;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useTheme().palette;
  const label = ratingLabel(plan);
  return (
    <PhotoPill testID="rating-badge" tone="light" gap={4} style={style}>
      {label === null ? null : <Icon name="star" size={13} color={p.ink} />}
      <Text height={null} numberOfLines={1} style={[strongCaption, { color: p.ink }]}>
        {label ?? NEW_PLAN_LABEL}
      </Text>
    </PhotoPill>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: PHOTO_BADGE_HEIGHT,
    paddingHorizontal: 10,
    borderRadius: pillRadius(PHOTO_BADGE_HEIGHT),
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
});
