import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import { ReviewItem } from '@/features/plan/components/ReviewItem';
import { openPlan } from '@/features/plan/navigation/open-plan';
import { AppRoutes, useSafeBack } from '@/router';
import { Button, Icon, ScreenHeader, Skeleton, StatusMessage, Text } from '@/ui/components';
import { PressableScale } from '@/ui/components/motion';
import { manropeFamily, pillRadius, Radii, touchSlop, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { reviewFilterAccessibilityLabel, verifiedReviewsText } from '../model/agency-format';
import { useAgencyReviewsViewModel, type ReviewFilter } from '../view-models/useAgencyReviewsViewModel';

const scoreType: TypeStyle = { fontSize: 22, fontFamily: manropeFamily('800'), letterSpacing: 0 };

/** Chips de filtro de 38 (los de las listas de planes). */
const CHIP_HEIGHT = 38;
/** Aire bajo la lista (el `padding-bottom: 40px` de las listas), más la zona segura. */
const LIST_BOTTOM = 40;
/** Alto de una reseña sin comentario (como `ReviewsSkeleton` de la ficha). */
const REVIEW_SKELETON_HEIGHT = 60;

export interface AgencyReviewsViewProps {
  agencyId: string;
}

/**
 * Todas las reseñas de una agencia (`/agencia/:id/resenas`, «Ver todas» de su página). Arriba, fijos:
 * «Volver» con «Reseñas» y el nombre de la agencia, el puntaje con el total de reseñas verificadas y
 * los filtros (chips con scroll de lado: «Todas N» y uno por plan con reseñas; el elegido con fondo
 * invertido, como los chips de Explorar). Debajo scrollea la lista de `ReviewItem`: con todas, cada una
 * dice de qué plan es y abre su ficha; con un plan elegido, no hace falta. Si la última página vino
 * completa, «Cargar más reseñas». Vacío por filtro, error con «Reintentar» y tirar para actualizar.
 * «Volver» sin historial lleva a la página de la agencia. El estado vive en
 * `useAgencyReviewsViewModel` (MVVM).
 */
export function AgencyReviewsView({ agencyId }: AgencyReviewsViewProps) {
  const p = useTheme().palette;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { catalog, reviews } = useDependencies();
  const vm = useAgencyReviewsViewModel({ catalog, reviews, agencyId });
  const { load, selectPlan, loadMore } = vm;
  const goBack = useSafeBack(AppRoutes.agency(agencyId));
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  // Sin `try/finally` (React Compiler desiste ante él): la promesa avisa al terminar.
  const refresh = useCallback(() => {
    setRefreshing(true);
    return load().finally(() => setRefreshing(false));
  }, [load]);

  const retry = (
    <Button variant="tonal" size="medium" icon="rotate-ccw" label="Reintentar" onPress={() => void load()} />
  );

  let body: ReactNode;
  if (vm.agency === null) {
    if (vm.loading) {
      body = <ReviewsPageSkeleton />;
    } else if (vm.error !== null) {
      body = (
        <StatusMessage icon="wifi-off" title="No pudimos cargar las reseñas" message={vm.error} details={vm.errorDetails} action={retry} />
      );
    } else {
      body = <StatusMessage icon="storefront" title="Agencia no disponible" message="Esta agencia no existe o ya no tiene planes publicados." />;
    }
  } else {
    const agency = vm.agency;
    const hasReviews = agency.reviewsTotal > 0;
    let list: ReactNode;
    if (vm.listLoading) {
      list = <ReviewCardsSkeleton />;
    } else if (vm.items.length === 0 && vm.error !== null) {
      list = <StatusMessage icon="wifi-off" title="No pudimos cargar las reseñas" message={vm.error} action={retry} />;
    } else if (vm.items.length === 0) {
      list = (
        <StatusMessage
          icon="message-circle"
          title="Sin reseñas"
          message={
            vm.selectedPlanId === null
              ? 'Esta agencia todavía no tiene reseñas publicadas.'
              : 'Este plan todavía no tiene reseñas publicadas.'
          }
        />
      );
    } else {
      list = (
        <>
          {vm.items.map((review) => (
            <ReviewItem
              key={review.id}
              review={review}
              agencyName={agency.name}
              onOpenPlan={vm.showPlanLink ? (planId) => openPlan(router, planId) : undefined}
            />
          ))}
          {vm.hasMore ? (
            <View style={styles.more}>
              {vm.loadMoreError ? (
                <Text height={null} style={[TypeScale.meta, styles.center, { color: p.muted }]}>
                  No pudimos cargar más reseñas.
                </Text>
              ) : null}
              <Button
                variant="outline"
                size="small"
                label="Cargar más reseñas"
                loading={vm.loadingMore}
                onPress={() => void loadMore()}
                style={styles.moreButton}
              />
            </View>
          ) : null}
        </>
      );
    }
    body = (
      <>
        {hasReviews ? (
          <>
            <View
              testID="agency-reviews-summary"
              accessible
              accessibilityLabel={`Puntaje ${agency.ratingText} de 5, ${verifiedReviewsText(agency.reviewsTotal)}`}
              style={styles.summary}
            >
              <Icon name="star" size={22} color={p.ink} />
              <Text height={null} style={[scoreType, { color: p.ink }]}>
                {agency.ratingText}
              </Text>
              <Text height={null} style={[TypeScale.meta, styles.shrink, { color: p.muted }]}>
                {verifiedReviewsText(agency.reviewsTotal)}
              </Text>
            </View>
            <ReviewFilters filters={vm.filters} selectedPlanId={vm.selectedPlanId} onSelect={(planId) => void selectPlan(planId)} />
          </>
        ) : null}
        <ScrollView
          testID="agency-reviews-scroll"
          style={styles.flex}
          contentContainerStyle={[styles.listContent, { paddingBottom: LIST_BOTTOM + insets.bottom }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              colors={[p.ink]}
              tintColor={p.ink}
              progressBackgroundColor={p.surface}
            />
          }
        >
          <View testID="agency-reviews-list" style={styles.list}>
            {list}
          </View>
        </ScrollView>
      </>
    );
  }

  return (
    <View testID="screen-AgencyReviewsView" style={[styles.flex, { backgroundColor: p.background }]}>
      <ScreenHeader testID="agency-reviews-header" title="Reseñas" subtitle={vm.agency?.name} onBack={goBack} />
      {body}
    </View>
  );
}

/**
 * Los filtros: «Todas N» y un chip por plan con reseñas («{título} N»), con scroll de lado. El elegido
 * se invierte como los demás chips (fondo y borde `ink`, texto `surface`) y se anuncia `selected`; el lector lee «Malecón
 * y lancha, 3 reseñas».
 */
function ReviewFilters({
  filters,
  selectedPlanId,
  onSelect,
}: {
  filters: readonly ReviewFilter[];
  selectedPlanId: string | null;
  onSelect: (planId: string | null) => void;
}) {
  const p = useTheme().palette;
  const slop = touchSlop(CHIP_HEIGHT);
  return (
    <ScrollView
      testID="agency-reviews-filters"
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.filtersScroll}
      contentContainerStyle={styles.filters}
    >
      {filters.map((filter) => {
        const selected = filter.planId === selectedPlanId;
        return (
          <PressableScale
            key={filter.planId ?? 'all'}
            scale="chip"
            accessibilityRole="button"
            accessibilityLabel={reviewFilterAccessibilityLabel(filter)}
            accessibilityState={{ selected }}
            hitSlop={{ top: slop, bottom: slop }}
            onPress={() => onSelect(filter.planId)}
            style={[
              styles.chip,
              { backgroundColor: selected ? p.ink : p.surface, borderColor: selected ? p.ink : p.borderStrong },
            ]}
          >
            <Text height={null} numberOfLines={1} style={[TypeScale.chip, styles.chipLabel, { color: selected ? p.surface : p.ink }]}>
              {`${filter.title} ${filter.count}`}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

/** Marcador de las reseñas en camino (al cambiar de filtro): tres tarjetas, ocultas al lector. */
function ReviewCardsSkeleton() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.skeletonCards}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={REVIEW_SKELETON_HEIGHT} radius={Radii.photo} />
      ))}
    </View>
  );
}

/** Marcador de la pantalla mientras llega la agencia: el puntaje, los chips y las primeras reseñas. */
function ReviewsPageSkeleton() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.skeletonPage}>
      <Skeleton width={200} height={28} radius={8} />
      <View style={styles.skeletonChips}>
        <Skeleton width={90} height={CHIP_HEIGHT} radius={pillRadius(CHIP_HEIGHT)} />
        <Skeleton width={150} height={CHIP_HEIGHT} radius={pillRadius(CHIP_HEIGHT)} />
      </View>
      <ReviewCardsSkeleton />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  // Los chips traen 2 arriba y 4 abajo (aire para la escala al presionar), como `CategoryChips`.
  filtersScroll: { flexGrow: 0, marginTop: 12 },
  filters: { gap: 8, paddingHorizontal: 16, paddingTop: 2, paddingBottom: 4 },
  chip: {
    height: CHIP_HEIGHT,
    paddingHorizontal: 14,
    borderRadius: pillRadius(CHIP_HEIGHT),
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipLabel: { maxWidth: 240 },
  listContent: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 10 },
  // En pantallas anchas (web) una columna de lectura centrada, como la ficha y la agencia.
  list: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 10 },
  more: { gap: 8, marginTop: 6 },
  moreButton: { minHeight: 48, borderRadius: pillRadius(48), alignSelf: 'stretch' },
  skeletonCards: { gap: 10 },
  skeletonPage: { gap: 14, paddingHorizontal: 16, paddingTop: 12 },
  skeletonChips: { flexDirection: 'row', gap: 8 },
});
