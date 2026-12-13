import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { itineraryDayLabel, itineraryDays, LABEL_EXPERIENCE_CATEGORY, type ItineraryStep, type Plan } from '@/core';
import { Icon, Skeleton, Text, type IconName } from '@/ui/components';
import { NewPlanBadge } from '@/ui/components/plan';
import { manropeFamily, Radii, TypeScale, useTheme, type TypeStyle } from '@/ui/theme';

import { HERO_HEIGHT, SHEET_OVERLAP } from './PlanGallery';

// Vive con la foto (los puntos de la galería van sobre lo que tapa la hoja); se reexporta aquí.
export { SHEET_OVERLAP };

const chipType: TypeStyle = { fontSize: 13, fontFamily: manropeFamily('700'), letterSpacing: 0 };
const ratingType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const reviewsType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), letterSpacing: 0 };
const includeType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('600'), letterSpacing: 0 };
const timeType: TypeStyle = { fontSize: 12, fontFamily: manropeFamily('700'), letterSpacing: 0 };
const stepType: TypeStyle = { fontSize: 15, fontFamily: manropeFamily('700'), letterSpacing: 0 };
const dayType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const policyTitleType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const policyType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('500'), lineHeight: 21, letterSpacing: 0 };

/** «6 reseñas verificadas» / «1 reseña verificada». */
export function verifiedReviewsLabel(count: number): string {
  return count === 1 ? '1 reseña verificada' : `${count} reseñas verificadas`;
}

/** Píldora de 30 de la cabecera de la hoja: la categoría en gris, duración y lugar en blanco con borde. */
function FactChip({ testID, icon, label, tone }: { testID: string; icon?: IconName; label: string; tone: 'tonal' | 'surface' }) {
  const p = useTheme().palette;
  return (
    <View
      testID={testID}
      style={[
        styles.factChip,
        tone === 'tonal' ? { backgroundColor: p.tonal } : { backgroundColor: p.surface, borderWidth: 1, borderColor: p.borderStrong },
      ]}
    >
      {icon ? <Icon name={icon} size={15} color={p.ink} /> : null}
      <Text height={null} numberOfLines={1} style={[chipType, { color: p.ink }]}>
        {label}
      </Text>
    </View>
  );
}

/** Lo de arriba de la hoja: categoría · duración · lugar, el título (26) y el puntaje. */
export function PlanFacts({ plan }: { plan: Plan }) {
  const p = useTheme().palette;
  return (
    <View style={styles.facts}>
      <View style={styles.chips}>
        <FactChip testID="plan-chip-category" tone="tonal" label={LABEL_EXPERIENCE_CATEGORY[plan.category]} />
        <FactChip testID="plan-chip-duration" tone="surface" icon="clock" label={plan.durationText} />
        <FactChip testID="plan-chip-place" tone="surface" icon="map-pin" label={plan.destination} />
      </View>
      <Text height={null} accessibilityRole="header" style={[TypeScale.planTitle, { color: p.ink }]}>
        {plan.title}
      </Text>
      {plan.isNew ? (
        <NewPlanBadge />
      ) : (
        <View style={styles.rating}>
          <Icon name="star" size={17} color={p.ink} />
          <Text height={null} style={[ratingType, { color: p.ink }]}>
            {plan.averageRating.toFixed(1)}
          </Text>
          <Text height={null} style={[reviewsType, { color: p.muted }]}>
            {verifiedReviewsLabel(plan.reviewsCount)}
          </Text>
        </View>
      )}
    </View>
  );
}

/** Una sección de la hoja: título 17/800 (encabezado) y su contenido a [gap]. */
export function DetailSection({ title, gap, children }: { title: string; gap: number; children: ReactNode }) {
  const p = useTheme().palette;
  return (
    <View style={{ gap }}>
      <Text height={null} accessibilityRole="header" style={[TypeScale.subtitle, { color: p.ink }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Párrafo 15/500/23 en `body` (la experiencia, el punto de encuentro). */
export function Paragraph({ children }: { children: string }) {
  const p = useTheme().palette;
  return <Text style={[TypeScale.body, { color: p.body }]}>{children}</Text>;
}

/**
 * Lo que dice «Incluye»: los textos del plan (`incluye`); si el plan no trae ninguno, los
 * indicadores de transporte, comida y hospedaje (para no perder esa información). Con textos, los
 * indicadores no se repiten: «Transporte» junto a «Transporte ida y vuelta» sobra.
 */
export function includedItems(plan: Plan): string[] {
  if (plan.includes.length > 0) return [...plan.includes];
  return [
    plan.includesTransport ? 'Transporte' : null,
    plan.includesFood ? 'Comida' : null,
    plan.includesLodging ? 'Hospedaje' : null,
  ].filter((item): item is string => item !== null);
}

/** Chips de 36 con check, radio 12, que se acomodan en varias líneas. */
export function IncludesChips({ items }: { items: readonly string[] }) {
  const p = useTheme().palette;
  return (
    <View style={styles.includes}>
      {items.map((item, i) => (
        <View
          key={`${i}-${item}`}
          testID="includes-chip"
          style={[styles.includeChip, { backgroundColor: p.surface, borderColor: p.border }]}
        >
          <Icon name="check" size={16} color={p.ink} />
          <Text style={[includeType, styles.shrinkable, { color: p.ink }]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Itinerario en una tarjeta, por día y hora: cada paso con su punto, la hora (12/700) y la
 * actividad (15/700). Si el plan dice días, cada día lleva encima su encabezado «Día 1», «Día 2»…
 * (14/800) y su propia línea de tiempo; un plan de un día se ve como siempre, sin encabezados. La
 * línea une los pasos y termina en el último de cada día (sin tramo colgando).
 */
export function ItineraryCard({ steps }: { steps: readonly ItineraryStep[] }) {
  const p = useTheme().palette;
  return (
    <View testID="itinerary-card" style={[styles.itinerary, { backgroundColor: p.surface, borderColor: p.border }]}>
      {itineraryDays(steps).map((group) => (
        <View key={group.day ?? 'no-day'}>
          {group.day !== null ? (
            <Text height={null} accessibilityRole="header" style={[dayType, styles.dayTitle, { color: p.ink }]}>
              {itineraryDayLabel(group.day)}
            </Text>
          ) : null}
          {group.steps.map((step, i) => (
            <View key={`${i}-${step.time}`} style={styles.step}>
              <View style={styles.rail}>
                <View style={[styles.dot, { backgroundColor: p.ink }]} />
                {i < group.steps.length - 1 ? <View testID="itinerary-line" style={[styles.line, { backgroundColor: p.border }]} /> : null}
              </View>
              <View style={styles.stepTexts}>
                <Text height={null} style={[timeType, { color: p.muted }]}>
                  {step.time}
                </Text>
                <Text height={null} style={[stepType, { color: p.ink }]}>
                  {step.activity}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** «Política de cancelación» con el escudo: la sección teñida (`mint`) de la ficha y del detalle de la reserva. */
export function CancellationPolicyCard({ text }: { text: string }) {
  const p = useTheme().palette;
  return (
    <View testID="cancellation-card" style={[styles.policy, { backgroundColor: p.mint }]}>
      <Icon name="shield" size={20} color={p.onMint} style={styles.policyIcon} />
      <View style={styles.policyTexts}>
        <Text height={null} accessibilityRole="header" style={[policyTitleType, { color: p.onMint }]}>
          Política de cancelación
        </Text>
        <Text style={[policyType, { color: p.inkSecondary }]}>{text}</Text>
      </View>
    </View>
  );
}

/**
 * Marcador de la ficha mientras carga SIN el plan de la tarjeta (enlace directo, reservas, reintentar):
 * la foto de 340 y la hoja encima con sus primeras líneas. Abierta desde una tarjeta no se usa: la
 * ficha pinta el plan de la tarjeta de una (L28). Hasta L28 llevaba la foto de la tarjeta encima, y al
 * llegar el plan esa imagen se desmontaba y la galería montaba OTRA: un cuadro vacío en la foto.
 */
export function PlanDetailSkeleton() {
  const p = useTheme().palette;
  return (
    <View testID="plan-detail-skeleton" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.skeletonHero}>
        <Skeleton height={HERO_HEIGHT} radius={0} />
      </View>
      <View style={[styles.skeletonSheet, { backgroundColor: p.background }]}>
        <View style={styles.chips}>
          <Skeleton width={70} height={30} radius={15} />
          <Skeleton width={110} height={30} radius={15} />
        </View>
        <Skeleton width={280} height={26} radius={8} />
        <Skeleton width={180} height={14} radius={6} />
        {/* «Compartir plan». */}
        <Skeleton width={158} height={40} radius={20} />
        <Skeleton height={74} radius={20} />
      </View>
    </View>
  );
}

/** Alto de una reseña sin comentario (14 + 30 + 14 + los bordes): el marcador no hace saltar la hoja. */
const REVIEW_SKELETON_HEIGHT = 60;
/** Cuántas reseñas se marcan mientras llegan: las del plan, hasta dos (la sección queda al final). */
const REVIEW_SKELETONS = 2;

/**
 * Las reseñas en camino (con el plan de la tarjeta a la vista, L28): una o dos tarjetas de relleno con
 * el radio de `ReviewItem`, ocultas al lector. Así la sección no dice «Carga al volver a abrir…» (eso
 * es para cuando llegaron 0) mientras la consulta todavía no volvió.
 */
export function ReviewsSkeleton({ count }: { count: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.reviewSkeletons}>
      {Array.from({ length: Math.max(1, Math.min(count, REVIEW_SKELETONS)) }, (_, i) => (
        <View key={i} testID="plan-reviews-skeleton">
          <Skeleton height={REVIEW_SKELETON_HEIGHT} radius={Radii.photo} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  skeletonHero: { height: HERO_HEIGHT, overflow: 'hidden' },
  reviewSkeletons: { gap: 10 },
  shrinkable: { flexShrink: 1 },
  facts: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  factChip: { height: 30, borderRadius: 15, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  includes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  includeChip: {
    minHeight: 36,
    maxWidth: '100%',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: Radii.includeChip,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itinerary: { padding: 16, borderRadius: Radii.photo, borderWidth: 1 },
  dayTitle: { marginBottom: 10 },
  step: { flexDirection: 'row', gap: 12, minHeight: 44 },
  rail: { width: 12, alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  line: { flex: 1, width: 2, marginTop: 4 },
  stepTexts: { flex: 1, gap: 1, paddingBottom: 12 },
  policy: { flexDirection: 'row', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 18 },
  policyIcon: { marginTop: 2 },
  policyTexts: { flex: 1, gap: 4 },
  skeletonSheet: {
    marginTop: -SHEET_OVERLAP,
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    paddingTop: 24,
    paddingHorizontal: 20,
    gap: 12,
  },
});
