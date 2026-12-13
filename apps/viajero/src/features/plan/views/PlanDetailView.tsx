import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useDependencies } from '@/composition';
import type { Plan, PublicReview } from '@/core';
import { toggleCompared, useCompareSelection } from '@/features/catalog/model/compare-selection';
import { DirectionsButton } from '@/features/shared/components/DirectionsButton';
import { showSnackbar, SnackbarHost } from '@/features/shared/components/snackbar';
import { AppRoutes, MAX_COMPARE, safeGoBack } from '@/router';
import { Button, IconButton, StatusMessage, Text } from '@/ui/components';
import { CompareToggle } from '@/ui/components/plan';
import { Radii, TypeScale, useReduceMotion, useTheme } from '@/ui/theme';

import { BookingBar } from '../components/BookingBar';
import { DateSheet } from '../components/DateSheet';
import { PlanGallery, PlanHeroStandIn } from '../components/PlanGallery';
import {
  CancellationPolicyCard,
  DetailSection,
  IncludesChips,
  includedItems,
  ItineraryCard,
  Paragraph,
  PlanDetailSkeleton,
  PlanFacts,
  ReviewsSkeleton,
  SHEET_OVERLAP,
} from '../components/PlanDetailParts';
import { PlanAgencyCard } from '../components/PlanAgencyCard';
import { GLASS_INSET, GLASS_SIZE, planTopBarMetrics, PlanTopBar } from '../components/PlanTopBar';
import { ReviewItem } from '../components/ReviewItem';
import { sharePlan } from '../device/share-plan';
import { takePlanPreview } from '../model/plan-preview';
import { useContainerTransform, type PlanStage } from '../hooks/use-container-transform';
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
 * título, puntaje, «Compartir plan», agencia, «La experiencia», «Incluye», «Itinerario», «Punto de encuentro»,
 * «Política de cancelación» y al final las reseñas (OK-7). Debajo del scroll (no encima), la barra
 * con la fecha elegida, el precio y «Reservar y pagar»; «Cambiar» abre «Elige la fecha». Comparar usa
 * la selección de Explorar (`compare-selection`). «Volver» y «Ver otros planes» usan `safeGoBack`
 * (abierta en frío no hay a dónde volver). El estado vive en `usePlanDetailViewModel` (MVVM).
 *
 * Abierta desde una tarjeta, la foto de la tarjeta crece hasta ser esta foto y al volver regresa a
 * su lugar (*container transform*, `useContainerTransform`); sin tarjeta, entra con fundido y subida.
 * Desde una tarjeta, además, la ficha pinta en el primer cuadro el plan que la tarjeta ya tenía
 * (`takePlanPreview`) y el VM lo refresca en segundo plano: sin esqueleto, y la galería (la foto de
 * arriba) es la MISMA vista antes y después del refresco (L28: el esqueleto con la foto de la tarjeta
 * se cambiaba por la galería y expo-image pintaba un cuadro vacío al decodificarla otra vez).
 */
export function PlanDetailView({ planId }: PlanDetailViewProps) {
  const p = useTheme().palette;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { catalog, reviews } = useDependencies();
  // El plan que ya tenía la tarjeta (una sola vez, solo si es este): se pinta de una (L28).
  const [preview] = useState(() => takePlanPreview(planId));
  const vm = usePlanDetailViewModel({ catalog, reviews, planId, initial: preview, notify: showSnackbar });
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
  const reduceMotion = useReduceMotion();
  const topBar = planTopBarMetrics(insets.top);
  const { glassTop, threshold } = topBar;
  const heroRef = useRef<ComponentRef<typeof View>>(null);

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
  const galleryX = useSharedValue(0);
  // La foto de la tarjeta crece hasta la de la ficha y vuelve (D-a); la barra de arriba tapa la foto.
  // «Atrás» del usuario («Volver», «Ver otros planes», back de Android): la vuelta y después navega.
  const transition = useContainerTransform({
    planId,
    heroRef,
    scrollY,
    galleryX,
    coveredTop: topBar.height,
    onBack: () => safeGoBack(router, AppRoutes.explore),
    canGoBack: () => router.canGoBack(),
    heroPhoto: vm.plan?.mainPhoto ?? null,
  });
  const goBack = transition.back;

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
    // Solo sin el plan de la tarjeta (enlace directo, reservas, reintentar): desde una tarjeta la
    // ficha ya tiene plan en el primer cuadro y su galería es la foto que crece.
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
    // Desde una tarjeta, por etapas (`transition.stage`): el primer render es solo la foto de arriba; un
    // cuadro después de que empieza a crecer, lo del primer viewport (cabecera, agencia, «La experiencia»,
    // «Incluye», la barra, comparar); con la apertura quieta, lo de abajo, las otras fotos, la barra de
    // arriba y «Elige la fecha». Nada se remonta entre etapas: cada parte entra en su lugar del árbol.
    const firstScreen = transition.stage !== 'photo';
    const complete = transition.stage === 'full';
    topBarLayer = complete ? (
      <PlanTopBar title={plan.title} scrollY={scrollY} metrics={topBar} reduceMotion={reduceMotion} solid={!photoOnTop} />
    ) : null;
    compare = firstScreen ? (
      <CompareToggle
        size={GLASS_SIZE}
        planTitle={plan.title}
        selected={selection.some((s) => s.id === plan.id)}
        onPress={() => toggleCompare(plan)}
        style={[styles.glass, { top: glassTop, right: GLASS_INSET }]}
      />
    ) : null;
    body = (
      <>
        <View testID="plan-detail-content" style={styles.flex}>
          {/* Detrás del scroll (que la tapa): la vuelta desde la ficha scrolleada necesita la foto entera. */}
          {transition.standIn !== null ? <PlanHeroStandIn plan={plan} top={transition.standIn.top} page={transition.standIn.page} /> : null}
          <Animated.ScrollView
            testID="plan-detail-scroll"
            style={styles.flex}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={onScroll}
            // Scrollear antes de que la apertura termine: lo de abajo se monta en el acto.
            onScrollBeginDrag={complete ? undefined : transition.showFull}
          >
            <PlanGallery
              plan={plan}
              heroRef={heroRef}
              scrollX={galleryX}
              onHeroDisplay={transition.onHeroDisplay}
              firstPhotoOnly={!complete}
              dots={firstScreen}
              onDragStart={complete ? undefined : transition.showFull}
            />
            <Animated.View testID="plan-detail-sheet" style={[styles.sheet, { backgroundColor: p.background }, transition.sheetStyle]}>
              <PlanDetailContent plan={plan} reviews={vm.reviews} reviewsLoading={vm.reviewsLoading} stage={transition.stage} />
            </Animated.View>
          </Animated.ScrollView>
        </View>
        {/* Debajo del scroll, no encima: el contenido termina donde empieza la barra. */}
        <Animated.View testID="plan-detail-bar" style={transition.barStyle}>
          {firstScreen ? (
            <BookingBar
              plan={plan}
              selectedDate={vm.selectedDate}
              onChangeDate={vm.openDateSheet}
              onBook={(f) => router.push(AppRoutes.checkout(plan.id, f.id) as Href)}
              onSeeOtherPlans={goBack}
              onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
            />
          ) : null}
        </Animated.View>
        {/* «Cambiar» antes de que la apertura termine la abre igual (se monta ya abierta). */}
        {complete || vm.dateSheetOpen ? (
          <DateSheet
            visible={vm.dateSheetOpen}
            groups={vm.dateGroups}
            pendingId={vm.pendingDate?.id ?? null}
            confirmLabel={vm.confirmLabel}
            onPick={vm.pickDate}
            onConfirm={vm.confirmDate}
            onClose={vm.closeDateSheet}
          />
        ) : null}
        {firstScreen ? (
          <>
            <SnackbarHost bottomOffset={barHeight === null ? undefined : barHeight + SNACKBAR_ABOVE_BAR} />
            {/* Con la ficha todavía invisible sobre la tarjeta, la barra de estado no cambia. */}
            {focused && photoOnTop ? <StatusBar style="light" /> : null}
          </>
        ) : null}
      </>
    );
  }

  // La ficha es un `transparentModal` (Android y web): debajo sigue la lista. El velo la apaga y la
  // ficha entera vive en un recorte que crece desde la foto de la tarjeta (`useContainerTransform`).
  return (
    <View testID="plan-transition" style={styles.flex} onLayout={transition.onLayout}>
      <Animated.View
        testID="plan-transition-veil"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill, { backgroundColor: p.background }, transition.veilStyle]}
      />
      <Animated.View testID="plan-transition-clip" style={[styles.clip, transition.clipStyle]}>
        <Animated.View
          testID="plan-transition-content"
          style={[styles.content, { width: transition.size.width, height: transition.size.height }, transition.contentStyle]}
        >
          <View testID="screen-PlanDetailView" style={[styles.flex, { backgroundColor: p.background }]}>
            {/* Primero en el árbol (TalkBack los lee antes que la hoja) y encima de todo con `zIndex`. */}
            <Animated.View testID="plan-detail-glass" pointerEvents="box-none" style={[styles.glassLayer, transition.glassStyle]}>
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
            </Animated.View>
            {body}
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/**
 * Lo que scrollea en la hoja: cada bloque a 18 del anterior, como el mockup. Con el plan de la
 * tarjeta a la vista las reseñas pueden no haber llegado ([reviewsLoading]): su sección espera. Desde
 * una tarjeta va por etapas ([stage]): vacía en el primer render, el primer viewport y después lo de
 * abajo, cada parte en su lugar (no se remonta lo que ya estaba).
 */
function PlanDetailContent({
  plan,
  reviews,
  reviewsLoading,
  stage,
}: {
  plan: Plan;
  reviews: readonly PublicReview[];
  reviewsLoading: boolean;
  stage: PlanStage;
}) {
  return (
    <View testID="plan-detail-column" style={styles.column}>
      {stage !== 'photo' ? <PlanFirstScreen plan={plan} /> : null}
      {stage === 'full' ? <PlanBelowFold plan={plan} reviews={reviews} reviewsLoading={reviewsLoading} /> : null}
    </View>
  );
}

/** Lo de la hoja que se ve al abrir (el primer viewport): la cabecera, «Compartir plan», la agencia, «La experiencia» e «Incluye». */
function PlanFirstScreen({ plan }: { plan: Plan }) {
  const included = includedItems(plan);
  return (
    <>
      <PlanFacts plan={plan} />
      <Button
        variant="outline"
        size="small"
        icon="share"
        label="Compartir plan"
        accessibilityHint="Abre las opciones para compartir"
        onPress={() => void sharePlan(plan)}
        style={styles.share}
      />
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
    </>
  );
}

/**
 * Lo de abajo del primer viewport: itinerario (por día y hora), punto de encuentro (con «Cómo llegar»
 * si la agencia lo marcó en el mapa), política y las reseñas.
 */
function PlanBelowFold({ plan, reviews, reviewsLoading }: { plan: Plan; reviews: readonly PublicReview[]; reviewsLoading: boolean }) {
  const p = useTheme().palette;
  return (
    <>
      {plan.itinerary.length > 0 ? (
        <DetailSection title="Itinerario" gap={12}>
          <ItineraryCard steps={plan.itinerary} />
        </DetailSection>
      ) : null}
      {plan.meetingPoint !== '' ? (
        <DetailSection title="Punto de encuentro" gap={6}>
          <Paragraph>{plan.meetingPoint}</Paragraph>
          {plan.meetingPointCoordinates !== null ? (
            <DirectionsButton coordinates={plan.meetingPointCoordinates} style={styles.directions} />
          ) : null}
        </DetailSection>
      ) : null}
      {plan.cancellationPolicy !== '' ? <CancellationPolicyCard text={plan.cancellationPolicy} /> : null}
      {plan.reviewsCount > 0 ? (
        <DetailSection title={`Reseñas verificadas (${plan.reviewsCount})`} gap={10}>
          {reviews.length > 0 ? (
            reviews.map((r) => <ReviewItem key={r.id} review={r} agencyName={plan.agency?.name ?? null} />)
          ) : reviewsLoading ? (
            <ReviewsSkeleton count={plan.reviewsCount} />
          ) : (
            <Text style={[TypeScale.meta, { color: p.muted }]}>Carga al volver a abrir…</Text>
          )}
        </DetailSection>
      ) : null}
    </>
  );
}

/** Ancho máximo de la columna de texto de la ficha (lectura cómoda en web). */
const MAX_CONTENT_WIDTH = 720;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // El recorte del container transform: posición, tamaño y radio los anima Reanimated.
  clip: { position: 'absolute', overflow: 'hidden' },
  // La ficha entera, del tamaño de la ventana, escalada desde arriba a la izquierda (como el mockup).
  content: { position: 'absolute', left: 0, top: 0, transformOrigin: 'left top' },
  // Los botones de vidrio y la barra de arriba, fijos sobre el scroll; entran y salen juntos.
  glassLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 2 },
  glass: { position: 'absolute', zIndex: 2 },
  // La hoja monta los últimos 28 de la foto con las esquinas redondeadas (y = 312 con scroll 0, como
  // el mockup) y scrollea con ella.
  sheet: {
    marginTop: -SHEET_OVERLAP,
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
  },
  share: { alignSelf: 'flex-start' },
  // «Cómo llegar» bajo la dirección: su ícono alineado con el texto (el botón trae 12 de relleno).
  directions: { alignSelf: 'flex-start', marginLeft: -12 },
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
