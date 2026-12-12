import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AgencySummary, Plan, PublicReview, RatingDistribution } from '@/core';
import { SECTION_RAIL_LIMIT } from '@/features/catalog/model/catalog-sections';
import { SHEET_OVERLAP } from '@/features/plan/components/PlanGallery';
import { GLASS_INSET, GLASS_SIZE, PlanTopBar } from '@/features/plan/components/PlanTopBar';
import { useHeroTopBar } from '@/features/shared/hooks/use-hero-top-bar';
import { Icon, IconButton, Text } from '@/ui/components';
import { Rail, RAIL_PADDING } from '@/ui/components/motion';
import { PLAN_RAIL_CARD_WIDTH, PlanRailCard } from '@/ui/components/plan';
import { linkStyle, manropeFamily, Radii, touchSlop, TypeScale, useReduceMotion, useTheme, type TypeStyle } from '@/ui/theme';

import { AgencyAvatarRing, AgencyCover, AgencyMeta } from './AgencyParts';
import { AgencyReviewsSection } from './AgencyReviews';

/** Portada de la página (`FinalAgencia`). */
export const AGENCY_HERO_HEIGHT = 220;
const AVATAR_SIZE = 68;
const AVATAR_RING = 4;
/** Cuánto sube el avatar sobre la portada, desde el borde de la hoja. */
const AVATAR_OVERLAP = 26;
/** Ancho máximo de la columna en pantallas anchas (web), como la ficha. */
const MAX_CONTENT_WIDTH = 720;
/** Aire bajo el carril (`padding-bottom: 40px`), menos los 4 que `Rail` ya deja para la escala al presionar. */
const RAIL_BOTTOM = 36;

/** Degradado oscuro arriba para que «Volver» y la barra de estado se lean sobre cualquier portada. */
const HERO_GRADIENT: ViewStyle = { backgroundImage: 'linear-gradient(180deg, rgba(18,18,18,0.3) 0%, rgba(18,18,18,0) 40%)' };

const type = (fontSize: number, weight: '600' | '800'): TypeStyle => ({ fontSize, fontFamily: manropeFamily(weight), letterSpacing: 0 });
const sectionType = type(18, '800');
const rntTitleType = type(15, '800');
const rntNumberType = type(13, '600');

export interface AgencyContentProps {
  agency: AgencySummary;
  plans: readonly Plan[];
  /** De `plans[0].agency` (el VM); null si no hay planes que lo traigan. */
  rntNumber: string | null;
  onRefresh: () => Promise<void>;
  onBack: () => void;
  /** «Ver todos» → `/agencia/{id}/planes` (la lista de T8). */
  onSeeAll: () => void;
  /** Lo de la sección de reseñas (solo se pinta si la agencia tiene alguna). */
  reviews: AgencyReviewsData;
  /** «Ver todas» / «Ver las N reseñas» → `/agencia/{id}/resenas`. */
  onSeeAllReviews: () => void;
  onRetryReviews: () => void;
  /** El enlace al plan de una reseña: abre su ficha. */
  onOpenPlan: (planId: string) => void;
}

/** Lo que el VM sabe de las reseñas de la agencia. */
export interface AgencyReviewsData {
  latest: readonly PublicReview[];
  distribution: RatingDistribution | null;
  error: boolean;
}

/**
 * La página de una agencia cargada (`FinalAgencia`): la portada de 220 con el degradado y «Volver» de
 * vidrio fijo arriba; la hoja que la monta 28 (radio 28) con el avatar de 68 y aro de 4 del fondo
 * subido 26 sobre la portada, el nombre 26/800, la meta «★ 4.6 (14) · Guatapé · 3 planes», la tarjeta
 * «Agencia verificada · Registro Nacional de Turismo {rnt}», la descripción y «Planes publicados (N)»
 * con «Ver todos»; debajo el carril de `PlanRailCard` de agencia (220 × 240), que abre la ficha desde
 * la foto (container transform, T10). Si la agencia tiene reseñas, al final «Reseñas verificadas»
 * (`AgencyReviewsSection`).
 *
 * Como la ficha y el detalle de la reserva: portada y hoja suben juntas; cuando la hoja llega a
 * «Volver» aparece detrás la barra con el nombre (`PlanTopBar`) y los íconos de la barra de estado
 * pasan de claros a los del tema. El avatar queda ENCIMA de la portada: la hoja va después de ella en
 * el árbol y con `zIndex: 1` (en el canvas la portada lo tapaba hasta el `z-index: 1`).
 */
export function AgencyContent({
  agency,
  plans,
  rntNumber,
  onRefresh,
  onBack,
  onSeeAll,
  reviews,
  onSeeAllReviews,
  onRetryReviews,
  onOpenPlan,
}: AgencyContentProps) {
  const p = useTheme().palette;
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { metrics, scrollY, onScroll, photoOnTop, lightStatusBar } = useHeroTopBar(AGENCY_HERO_HEIGHT);
  const [refreshing, setRefreshing] = useState(false);
  const description = agency.description.trim();

  // `.finally()` y no `try/finally`: así el componente puede pasar por React Compiler (L10 e).
  const refresh = () => {
    setRefreshing(true);
    return onRefresh().finally(() => setRefreshing(false));
  };

  return (
    <View style={[styles.flex, { backgroundColor: p.background }]}>
      {lightStatusBar ? <StatusBar style="light" /> : null}
      {/* Primero en el árbol: el lector lee «Volver» antes que la hoja. */}
      <IconButton
        variant="glass"
        icon="arrow-left"
        size={GLASS_SIZE}
        iconSize={22}
        accessibilityLabel="Volver"
        onPress={onBack}
        style={[styles.glass, { top: metrics.glassTop }]}
      />
      <PlanTopBar testID="agency-top-bar" title={agency.name} scrollY={scrollY} metrics={metrics} reduceMotion={reduceMotion} solid={!photoOnTop} />
      <Animated.ScrollView
        testID="agency-scroll"
        style={styles.flex}
        onScroll={onScroll}
        scrollEventThrottle={16}
        alwaysBounceVertical
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[p.ink]} tintColor={p.ink} />}
      >
        <View testID="agency-hero" style={styles.hero}>
          <AgencyCover agency={agency} />
          <View
            testID="agency-hero-gradient"
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[StyleSheet.absoluteFill, HERO_GRADIENT]}
          />
        </View>
        <View testID="agency-sheet" style={[styles.sheet, { backgroundColor: p.background, paddingBottom: RAIL_BOTTOM + insets.bottom }]}>
          <View testID="agency-column" style={styles.column}>
            <View style={styles.about}>
              <AgencyAvatarRing
                testID="agency-avatar-ring"
                agency={agency}
                size={AVATAR_SIZE}
                ring={AVATAR_RING}
                color={p.background}
                style={styles.avatar}
              />
              <Text accessibilityRole="header" style={[TypeScale.planTitle, { color: p.ink }]}>
                {agency.name}
              </Text>
              <AgencyMeta testID="agency-meta" agency={agency} size="page" />
              <RntCard rntNumber={rntNumber} />
              {description !== '' ? <Text style={[TypeScale.body, { color: p.body }]}>{description}</Text> : null}
            </View>
            <View style={styles.plansHeader}>
              <Text height={null} accessibilityRole="header" style={[sectionType, styles.shrink, { color: p.ink }]}>
                {`Planes publicados (${plans.length})`}
              </Text>
              {plans.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Ver todos los planes de ${agency.name}`}
                  hitSlop={{ top: touchSlop(20), bottom: touchSlop(20), left: 8, right: 8 }}
                  onPress={onSeeAll}
                  style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                >
                  <Text height={null} style={[TypeScale.chip, linkStyle(p)]}>
                    Ver todos
                  </Text>
                </Pressable>
              ) : null}
            </View>
            {plans.length === 0 ? (
              <Text style={[TypeScale.body, { color: p.muted }]}>Esta agencia no tiene planes disponibles por ahora.</Text>
            ) : (
              <Rail
                testID="agency-plans-rail"
                itemWidth={PLAN_RAIL_CARD_WIDTH}
                // Como los carriles de Explorar: «Ver todos» lista el resto.
                data={plans.slice(0, SECTION_RAIL_LIMIT)}
                keyExtractor={(plan) => plan.id}
                renderItem={({ item }) => <PlanRailCard plan={item} variant="agency" />}
                style={styles.rail}
              />
            )}
            {agency.reviewsTotal > 0 ? (
              <AgencyReviewsSection
                agency={agency}
                latest={reviews.latest}
                distribution={reviews.distribution}
                error={reviews.error}
                onSeeAll={onSeeAllReviews}
                onRetry={onRetryReviews}
                onOpenPlan={onOpenPlan}
              />
            ) : null}
          </View>
        </View>
      </Animated.ScrollView>
    </View>
  );
}

/**
 * «Agencia verificada · Registro Nacional de Turismo {rnt}»: tarjeta blanca de radio 20 con el escudo
 * sobre menta. `agencias_publicas` solo devuelve agencias habilitadas, así que el título siempre vale;
 * el número sale del plan embebido y, sin planes que lo traigan, la tarjeta no inventa uno. Una sola
 * parada para el lector.
 */
function RntCard({ rntNumber }: { rntNumber: string | null }) {
  const p = useTheme().palette;
  const registry = rntNumber === null ? null : `Registro Nacional de Turismo ${rntNumber}`;
  return (
    <View
      testID="agency-rnt-card"
      accessible
      accessibilityLabel={registry === null ? 'Agencia verificada' : `Agencia verificada, ${registry}`}
      style={[styles.rnt, { backgroundColor: p.surface, borderColor: p.border }]}
    >
      <View testID="agency-rnt-icon" style={[styles.rntIcon, { backgroundColor: p.mint }]}>
        <Icon name="shield-check" size={21} color={p.onMint} />
      </View>
      <View style={styles.rntTexts}>
        <Text height={null} style={[rntTitleType, { color: p.ink }]}>
          Agencia verificada
        </Text>
        {registry !== null ? (
          <Text height={null} style={[rntNumberType, { color: p.muted }]}>
            {registry}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const RNT_ICON = 42;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  glass: { position: 'absolute', left: GLASS_INSET, zIndex: 2 },
  hero: { height: AGENCY_HERO_HEIGHT, overflow: 'hidden' },
  // Después de la portada y por encima de ella: el avatar sube 26 sobre la foto.
  sheet: {
    zIndex: 1,
    marginTop: -SHEET_OVERLAP,
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    paddingHorizontal: RAIL_PADDING,
  },
  // En pantallas anchas (web) una columna de lectura centrada; la portada sigue a todo el ancho.
  column: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: 16 },
  about: { gap: 10 },
  avatar: { marginTop: -AVATAR_OVERLAP },
  plansHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 8 },
  shrink: { flexShrink: 1 },
  // El carril va de borde a borde (su propio aire de 16) y sus 2 de arriba ya cuentan en los 16 del mockup.
  rail: { marginHorizontal: -RAIL_PADDING, marginTop: -2 },
  rnt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: Radii.photo,
    borderWidth: 1,
  },
  rntIcon: { width: RNT_ICON, height: RNT_ICON, borderRadius: RNT_ICON / 2, alignItems: 'center', justifyContent: 'center' },
  rntTexts: { flex: 1, minWidth: 0, gap: 2 },
});
