import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import type { Plan, Review } from '@/core';
import { toggleCompared, useCompareSelection } from '@/features/catalog/compare-selection';
import { showSnackbar, SnackbarHost } from '@/features/shared/snackbar';
import { AppRoutes, MAX_COMPARE, safeGoBack } from '@/router';
import { Button, IconButton, StatusMessage, Text } from '@/ui/components';
import { CompareToggle } from '@/ui/components/plan';
import { Radii, TypeScale, useTheme } from '@/ui/theme';

import { BookingBar } from '../components/BookingBar';
import { DateSheet } from '../components/DateSheet';
import { HERO_HEIGHT, PlanGallery } from '../components/PlanGallery';
import {
  CancellationPolicyCard,
  DetailSection,
  IncludesChips,
  includedItems,
  ItineraryCard,
  Paragraph,
  PlanDetailSkeleton,
  PlanFacts,
  SHEET_OVERLAP,
} from '../components/PlanDetailParts';
import { PlanAgencyCard } from '../components/PlanAgencyCard';
import { ReviewItem } from '../components/ReviewItem';
import { usePlanDetailViewModel } from '../view-models/usePlanDetailViewModel';

/** Botones de vidrio: 48 a 16 de los bordes; arriba, 5 bajo la barra de estado (52 sobre los 47 del mockup). */
const GLASS_SIZE = 48;
const GLASS_INSET = 16;
const GLASS_BELOW_STATUS_BAR = 5;
/** Aire entre el aviso y la barra de reserva. */
const SNACKBAR_ABOVE_BAR = 20;

/**
 * La foto sigue bajo la barra de estado: la hoja (que empieza en y = 340 − 28 − scroll) todavía no
 * llegó a la zona segura de arriba. Mientras tanto los íconos van claros sobre el degradado.
 */
export function photoUnderStatusBar(scrollY: number, topInset: number): boolean {
  return HERO_HEIGHT - SHEET_OVERLAP - scrollY > topInset;
}

export interface PlanDetailViewProps {
  planId: string;
}

/**
 * Ficha del plan (`/plan/:id`, `FinalPlan`): arriba del scroll la foto de 340 (galería con las fotos
 * reales y el degradado) y la hoja que la monta 28 (radio 28); foto y hoja suben juntas, así en un
 * teléfono bajo se lee con toda la altura menos la barra. Los botones de vidrio «Volver» y «Agregar
 * a comparar» quedan fijos encima. La hoja trae: categoría · duración · lugar,
 * título, puntaje, agencia, «La experiencia», «Incluye», «Itinerario», «Punto de encuentro»,
 * «Política de cancelación» y al final las reseñas (OK-7). Debajo del scroll (no encima), la barra
 * con la fecha elegida, el precio y «Reservar»; «Cambiar» abre «Elige la fecha». Comparar usa la
 * selección de Explorar (`compare-selection`). «Volver» y «Ver otros planes» usan `safeGoBack`
 * (abierta en frío no hay a dónde volver). El estado vive en `usePlanDetailViewModel` (MVVM).
 */
export function PlanDetailView({ planId }: PlanDetailViewProps) {
  const p = useTheme().palette;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { catalog, reviews } = useDependencies();
  const vm = usePlanDetailViewModel({ catalog, reviews, planId });
  const selection = useCompareSelection();
  const [barHeight, setBarHeight] = useState<number | null>(null);
  const [photoOnTop, setPhotoOnTop] = useState(true);
  // La barra de estado de RN es una pila: si checkout queda encima, la clara de la ficha no manda.
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const { load } = vm;
  const goBack = () => safeGoBack(router, AppRoutes.explore);
  const glassTop = Math.max(GLASS_INSET, insets.top + GLASS_BELOW_STATUS_BAR);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleCompare = (plan: Plan) => {
    if (!toggleCompared(plan)) showSnackbar(`Puedes comparar hasta ${MAX_COMPARE} planes a la vez.`);
  };

  let body;
  let compare = null;
  if (vm.loading) {
    body = <PlanDetailSkeleton />;
  } else if (vm.error !== null || vm.plan === null) {
    body = (
      <View style={[styles.flex, { paddingTop: glassTop + GLASS_SIZE }]}>
        <StatusMessage
          icon="wifi-off"
          title="No pudimos cargar el plan"
          message={vm.error ?? ''}
          action={<Button variant="tonal" size="medium" icon="rotate-ccw" label="Reintentar" onPress={() => void vm.load()} />}
        />
      </View>
    );
  } else {
    const plan = vm.plan;
    compare = (
      <CompareToggle
        size={GLASS_SIZE}
        selected={selection.some((s) => s.id === plan.id)}
        onPress={() => toggleCompare(plan)}
        style={[styles.glass, { top: glassTop, right: GLASS_INSET }]}
      />
    );
    body = (
      <>
        <View testID="plan-detail-content" style={styles.flex}>
          <ScrollView
            testID="plan-detail-scroll"
            style={styles.flex}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={(event) => setPhotoOnTop(photoUnderStatusBar(event.nativeEvent.contentOffset.y, insets.top))}
          >
            <PlanGallery plan={plan} />
            <View testID="plan-detail-sheet" style={[styles.sheet, { backgroundColor: p.background }]}>
              <PlanDetailContent plan={plan} reviews={vm.reviews} />
            </View>
          </ScrollView>
        </View>
        {/* Debajo del scroll, no encima: el contenido termina donde empieza la barra. */}
        <BookingBar
          plan={plan}
          selectedDate={vm.selectedDate}
          onChangeDate={vm.openDateSheet}
          onBook={(f) => router.push(AppRoutes.checkout(plan.id, f.id) as Href)}
          onSeeOtherPlans={goBack}
          onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
        />
        <DateSheet
          visible={vm.dateSheetOpen}
          groups={vm.dateGroups}
          pendingId={vm.pendingDate?.id ?? null}
          confirmLabel={vm.confirmLabel}
          onPick={vm.pickDate}
          onConfirm={vm.confirmDate}
          onClose={vm.closeDateSheet}
        />
        <SnackbarHost bottomOffset={barHeight === null ? undefined : barHeight + SNACKBAR_ABOVE_BAR} />
        {focused && photoOnTop ? <StatusBar style="light" /> : null}
      </>
    );
  }

  return (
    <View testID="screen-PlanDetailView" style={[styles.flex, { backgroundColor: p.background }]}>
      {/* Primero en el árbol (TalkBack los lee antes que la hoja) y encima de todo con `zIndex`. */}
      <IconButton
        variant="glass"
        icon="arrow-left"
        iconSize={22}
        accessibilityLabel="Volver"
        onPress={goBack}
        style={[styles.glass, { top: glassTop, left: GLASS_INSET }]}
      />
      {compare}
      {body}
    </View>
  );
}

/** Lo que scrollea en la hoja: cada bloque a 18 del anterior, como el mockup. */
function PlanDetailContent({ plan, reviews }: { plan: Plan; reviews: readonly Review[] }) {
  const p = useTheme().palette;
  const included = includedItems(plan);
  return (
    <View testID="plan-detail-column" style={styles.column}>
      <PlanFacts plan={plan} />
      {plan.agency !== null ? <PlanAgencyCard agency={plan.agency} /> : null}
      {plan.description !== '' ? (
        <DetailSection title="La experiencia" gap={6}>
          <Paragraph>{plan.description}</Paragraph>
        </DetailSection>
      ) : null}
      {included.length > 0 ? (
        <DetailSection title="Incluye" gap={10}>
          <IncludesChips items={included} />
        </DetailSection>
      ) : null}
      {plan.itinerary.length > 0 ? (
        <DetailSection title="Itinerario" gap={12}>
          <ItineraryCard steps={plan.itinerary} />
        </DetailSection>
      ) : null}
      {plan.meetingPoint !== '' ? (
        <DetailSection title="Punto de encuentro" gap={6}>
          <Paragraph>{plan.meetingPoint}</Paragraph>
        </DetailSection>
      ) : null}
      {plan.cancellationPolicy !== '' ? <CancellationPolicyCard text={plan.cancellationPolicy} /> : null}
      {plan.reviewsCount > 0 ? (
        <DetailSection title={`Reseñas verificadas (${plan.reviewsCount})`} gap={10}>
          {reviews.length > 0 ? (
            reviews.map((r) => <ReviewItem key={r.id} review={r} />)
          ) : (
            <Text style={[TypeScale.meta, { color: p.muted }]}>Carga al volver a abrir…</Text>
          )}
        </DetailSection>
      ) : null}
    </View>
  );
}

/** Ancho máximo de la columna de texto de la ficha (lectura cómoda en web). */
const MAX_CONTENT_WIDTH = 720;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  glass: { position: 'absolute', zIndex: 2 },
  // La hoja monta los últimos 28 de la foto con las esquinas redondeadas (y = 312 con scroll 0, como
  // el mockup) y scrollea con ella.
  sheet: {
    marginTop: -SHEET_OVERLAP,
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
  },
  // En pantallas anchas (web) una columna de lectura centrada: sin esto las líneas cruzaban toda la
  // ventana. La foto sigue a todo el ancho; en el celular el tope no se nota.
  column: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingTop: 24,
    paddingLeft: 20,
    paddingRight: 20,
    paddingBottom: 24,
    gap: 18,
  },
});
