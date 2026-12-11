import { Pressable, StyleSheet, View } from 'react-native';

import type { AgencySummary, PublicReview, RatingDistribution } from '@/core';
import { ReviewItem } from '@/features/plan/components/ReviewItem';
import { Button, Icon, Skeleton, Text } from '@/ui/components';
import { manropeFamily, pillRadius, Radii, touchSlop, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { reviewCountText, reviewsPerStarLabel, seeAllReviewsLabel } from '../model/agency-format';

const sectionType: TypeStyle = { fontSize: 18, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const scoreType: TypeStyle = { fontSize: 40, lineHeight: 46, fontFamily: manropeFamily('800'), letterSpacing: 0 };

/** El botón «Ver las N reseñas»: 48 de alto, píldora. */
const SEE_ALL_HEIGHT = 48;
/** Alto de la barra de cada puntaje. */
const BAR_HEIGHT = 8;
/** Lo que mide la tarjeta del puntaje (para que el marcador no haga saltar la página). */
const SUMMARY_SKELETON_HEIGHT = 132;
/** Alto de una reseña sin comentario (como `ReviewsSkeleton` de la ficha). */
const REVIEW_SKELETON_HEIGHT = 60;

export interface AgencyReviewsSectionProps {
  agency: Pick<AgencySummary, 'name' | 'rating' | 'ratingText' | 'reviewsTotal'>;
  /** Las más recientes (el VM pide 3). */
  latest: readonly PublicReview[];
  /** Null mientras no llega (o si falló). */
  distribution: RatingDistribution | null;
  /** La carga falló y no hay nada que mostrar. */
  error: boolean;
  onSeeAll: () => void;
  onRetry: () => void;
  onOpenPlan: (planId: string) => void;
}

/**
 * «Reseñas verificadas (N)» de la página de la agencia, debajo de sus planes (solo si tiene reseñas:
 * lo decide `AgencyContent`). El título con «Ver todas»; la tarjeta del puntaje (el grande con sus
 * estrellas a la izquierda y una barra por puntaje a la derecha); las reseñas más recientes, cada una
 * con el plan del que es (abre su ficha); y «Ver las N reseñas». Mientras llegan, un marcador oculto al
 * lector; si fallan, un aviso corto con «Reintentar» que no rompe el resto de la página.
 */
export function AgencyReviewsSection({ agency, latest, distribution, error, onSeeAll, onRetry, onOpenPlan }: AgencyReviewsSectionProps) {
  const p = useTheme().palette;
  let body;
  if (distribution !== null) {
    body = (
      <>
        <RatingSummary agency={agency} distribution={distribution} />
        {latest.map((review) => (
          <ReviewItem key={review.id} review={review} agencyName={agency.name} onOpenPlan={onOpenPlan} />
        ))}
        <Button
          variant="outline"
          size="small"
          label={seeAllReviewsLabel(agency.reviewsTotal)}
          onPress={onSeeAll}
          style={styles.seeAllButton}
        />
      </>
    );
  } else if (error) {
    body = (
      <View testID="agency-reviews-error" style={styles.error}>
        <Text height={null} style={[TypeScale.meta, styles.flex, { color: p.muted }]}>
          No pudimos cargar las reseñas.
        </Text>
        <Button variant="text" size="small" icon="rotate-ccw" label="Reintentar" onPress={onRetry} />
      </View>
    );
  } else {
    body = <AgencyReviewsSkeleton />;
  }
  return (
    <View testID="agency-reviews" style={styles.section}>
      <View style={styles.header}>
        <Text height={null} accessibilityRole="header" style={[sectionType, styles.shrink, { color: p.ink }]}>
          {`Reseñas verificadas (${agency.reviewsTotal})`}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver todas las reseñas de ${agency.name}`}
          hitSlop={{ top: touchSlop(20), bottom: touchSlop(20), left: 8, right: 8 }}
          onPress={onSeeAll}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Text height={null} style={[TypeScale.chip, { color: p.brand }]}>
            Ver todas
          </Text>
        </Pressable>
      </View>
      {body}
    </View>
  );
}

/**
 * La tarjeta del puntaje: a la izquierda el puntaje 40/800 con 5 estrellas y «N reseñas» (un solo
 * grupo para el lector: «Puntaje 4.6 de 5, 20 reseñas»); a la derecha una barra por puntaje, de 5 a
 * 1, con pista `tonal`, relleno de la marca del ancho de su parte y la cantidad («13 reseñas de 5
 * estrellas» para el lector).
 */
function RatingSummary({ agency, distribution }: { agency: AgencyReviewsSectionProps['agency']; distribution: RatingDistribution }) {
  const p = useTheme().palette;
  const filled = Math.round(agency.rating ?? 0);
  const count = reviewCountText(agency.reviewsTotal);
  return (
    <View testID="agency-rating-summary" style={[styles.summary, { backgroundColor: p.surface, borderColor: p.border }]}>
      <View
        testID="agency-rating-score"
        accessible
        accessibilityLabel={`Puntaje ${agency.ratingText} de 5, ${count}`}
        style={styles.score}
      >
        <Text height={null} style={[scoreType, { color: p.ink }]}>
          {agency.ratingText}
        </Text>
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Icon key={i} name="star" size={14} color={i <= filled ? p.brand : p.starOff} />
          ))}
        </View>
        <Text height={null} style={[TypeScale.caption, styles.scoreCaption, { color: p.muted }]}>
          {count}
        </Text>
      </View>
      <View style={styles.bars}>
        {distribution.buckets.map(({ stars, count: n }) => (
          <View
            key={stars}
            testID={`agency-rating-bar-${stars}`}
            accessible
            accessibilityLabel={reviewsPerStarLabel(n, stars)}
            style={styles.barRow}
          >
            <Text height={null} style={[TypeScale.caption, styles.barLabel, { color: p.muted }]}>
              {String(stars)}
            </Text>
            <View testID={`agency-rating-bar-${stars}-track`} style={[styles.track, { backgroundColor: p.tonal }]}>
              <View
                testID={`agency-rating-bar-${stars}-fill`}
                style={[styles.fill, { backgroundColor: p.brand, width: `${Math.round(distribution.share(stars) * 100)}%` }]}
              />
            </View>
            <Text height={null} style={[TypeScale.caption, styles.barCount, { color: p.muted }]}>
              {String(n)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Marcador mientras llegan: la tarjeta del puntaje y dos reseñas, oculto al lector. */
function AgencyReviewsSkeleton() {
  return (
    <View testID="agency-reviews-skeleton" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.skeleton}>
      <Skeleton height={SUMMARY_SKELETON_HEIGHT} radius={Radii.innerCard} />
      <Skeleton height={REVIEW_SKELETON_HEIGHT} radius={Radii.photo} />
      <Skeleton height={REVIEW_SKELETON_HEIGHT} radius={Radii.photo} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  section: { gap: 12, marginTop: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 16, borderRadius: Radii.innerCard, borderWidth: 1 },
  score: { alignItems: 'center', minWidth: 92 },
  stars: { flexDirection: 'row', gap: 1, marginTop: 2 },
  scoreCaption: { marginTop: 6 },
  bars: { flex: 1, gap: 6 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 10, textAlign: 'center' },
  track: { flex: 1, height: BAR_HEIGHT, borderRadius: BAR_HEIGHT / 2, overflow: 'hidden' },
  fill: { height: BAR_HEIGHT, borderRadius: BAR_HEIGHT / 2 },
  barCount: { minWidth: 22, textAlign: 'right' },
  seeAllButton: { minHeight: SEE_ALL_HEIGHT, borderRadius: pillRadius(SEE_ALL_HEIGHT), alignSelf: 'stretch' },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  skeleton: { gap: 12 },
});
