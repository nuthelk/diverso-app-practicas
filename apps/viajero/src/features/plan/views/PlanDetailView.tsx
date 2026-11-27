import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useDependencies } from '@/composition';
import type { Plan, Review } from '@/core';
import { toggleCompared, useCompareSelection } from '@/features/catalog/compare-selection';
import { showSnackbar, SnackbarHost } from '@/features/shared/snackbar';
import { AppRoutes, MAX_COMPARE, safeGoBack } from '@/router';
import { Button, IconButton, StatusMessage, Text } from '@/ui/components';
import { CompareToggle } from '@/ui/components/plan';
import { Radii, TypeScale, useReduceMotion, useTheme } from '@/ui/theme';

import { BookingBar } from '../components/BookingBar';
import { DateSheet } from '../components/DateSheet';
import { PlanGallery } from '../components/PlanGallery';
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
import { GLASS_INSET, GLASS_SIZE, planTopBarMetrics, PlanTopBar } from '../components/PlanTopBar';
import { ReviewItem } from '../components/ReviewItem';
import { usePlanDetailViewModel } from '../view-models/usePlanDetailViewModel';

/** Aire entre el aviso y la barra de reserva. */
const SNACKBAR_ABOVE_BAR = 20;

export interface PlanDetailViewProps {
  planId: string;
}

/**
 * Ficha del plan (`/plan/:id`, `FinalPlan`): arriba del scroll la foto de 340 (galería con las fotos
 * reales y el degradado) y la hoja que la monta 28 (radio 28); foto y hoja suben juntas, así en un
 * teléfono bajo se lee con toda la altura menos la barra. Los botones de vidrio «Volver» y «Agregar
 * a comparar» quedan fijos encima; al scrollear, cuando la hoja llega a ellos, aparece detrás una barra
 * con el fondo de la página y el título (`PlanTopBar`) y los íconos de la barra de estado pasan de
 * claros a los del tema, en el mismo umbral. La hoja trae: categoría · duración · lugar,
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
  /** La foto sigue debajo de los botones (antes del umbral): íconos claros y barra superior transparente. */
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
  const reduceMotion = useReduceMotion();
  const topBar = planTopBarMetrics(insets.top);
  const { glassTop, threshold } = topBar;

  // El scroll se lee en el hilo de UI: la opacidad de la barra sale de `scrollY` sin re-pintar React;
  // React solo se entera al cruzar el umbral (íconos de la barra de estado y toques de la barra).
  // Sin dependencias en el hook (en nativo se ignoran y avisan): el umbral, que cambia con la zona
  // segura, viaja en un shared value que el worklet lee al momento.
  const scrollY = useSharedValue(0);
  const pastThreshold = useSharedValue(false);
  const thresholdValue = useSharedValue(threshold);
  useEffect(() => {
    thresholdValue.set(threshold);
  }, [threshold, thresholdValue]);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      const y = event.contentOffset.y;
      scrollY.set(y);
      const past = y >= thresholdValue.get();
      if (past !== pastThreshold.get()) {
        pastThreshold.set(past);
        scheduleOnRN(setPhotoOnTop, !past);
      }
    },
  });

  useEffect(() => {
    void load();
  }, [load]);

  const toggleCompare = (plan: Plan) => {
    if (!toggleCompared(plan)) showSnackbar(`Puedes comparar hasta ${MAX_COMPARE} planes a la vez.`);
  };

  let body;
  let compare = null;
  let topBarLayer = null;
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
    topBarLayer = <PlanTopBar title={plan.title} scrollY={scrollY} metrics={topBar} reduceMotion={reduceMotion} solid={!photoOnTop} />;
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
          <Animated.ScrollView
            testID="plan-detail-scroll"
            style={styles.flex}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={onScroll}
          >
            <PlanGallery plan={plan} />
            <View testID="plan-detail-sheet" style={[styles.sheet, { backgroundColor: p.background }]}>
              <PlanDetailContent plan={plan} reviews={vm.reviews} />
            </View>
          </Animated.ScrollView>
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
      {/* Detrás de los botones (`zIndex` 1 contra 2) y encima del scroll. */}
      {topBarLayer}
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
