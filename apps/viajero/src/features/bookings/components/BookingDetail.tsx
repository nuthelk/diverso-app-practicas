import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookingStatus, formatCOP, noLineBreaks, type Booking } from '@/core';
import { ConfirmedItinerary } from '@/features/checkout/components/ConfirmedItinerary';
import { itineraryPreview } from '@/features/checkout/model/confirmation-text';
import { CancellationPolicyCard } from '@/features/plan/components/PlanDetailParts';
import { GLASS_INSET, GLASS_SIZE, PlanTopBar } from '@/features/plan/components/PlanTopBar';
import { useHeroTopBar } from '@/features/shared/hooks/use-hero-top-bar';
import { DirectionsButton } from '@/features/shared/components/DirectionsButton';
import { SnackbarHost } from '@/features/shared/components/snackbar';
import { BottomActionBar, Button, Card, Icon, IconButton, statusPillColors, Text, type IconName } from '@/ui/components';
import { mixColor } from '@/ui/components/motion';
import {
  manropeFamily,
  Radii,
  timingConfig,
  Timings,
  tracking,
  useReduceMotion,
  useTheme,
  type TypeStyle,
} from '@/ui/theme';

import {
  agencyCancellationNotice,
  bookingStatus,
  countdown,
  departureText,
  refundText,
  refundTone,
  travelersText,
  type BookingStatusLabel,
} from '../model/booking-format';
import { AgencyCancellationNotice } from './AgencyCancellationNotice';
import { refundColor } from './BookingCard';
import { BookingPhoto } from './BookingPhoto';

/** Foto de arriba (`FinalReservaDetalle`) y lo que la monta la hoja. */
export const DETAIL_HERO_HEIGHT = 240;
const SHEET_OVERLAP = 28;
/** Aire entre el aviso y la barra de abajo. */
const SNACKBAR_ABOVE_BAR = 20;
/** Los datos de pago y reembolso van alineados con el texto de las filas (ícono 17 + 8). */
const ROW_TEXT_INDENT = 25;

/** Degradado oscuro arriba para que «Volver» y la barra de estado se lean sobre cualquier foto. */
const HERO_GRADIENT: ViewStyle = { backgroundImage: 'linear-gradient(180deg, rgba(18,18,18,0.3) 0%, rgba(18,18,18,0) 40%)' };

const type = (fontSize: number, weight: '600' | '700' | '800', lineHeight?: number, letterSpacing = 0): TypeStyle => ({
  fontSize,
  fontFamily: manropeFamily(weight),
  ...(lineHeight === undefined ? null : { lineHeight }),
  letterSpacing,
});
const pillType = type(12, '800');
const codeType = type(12, '700', undefined, tracking(0.02, 12));
const titleType = type(23, '800', 28, tracking(-0.02, 23));
const agencyType = type(14, '600');
const rowType = type(14, '600');
const departureType = type(14, '800');
const paymentType = type(13, '600');
const refundType = type(13, '700');
const reviewedType = type(13, '700');

export interface BookingDetailProps {
  booking: Booking;
  canCancel: boolean;
  canReview: boolean;
  onBack: () => void;
  onCancel: () => void;
  onPay: () => void;
  onVerify: () => void;
  onReview: () => void;
  onSeePlan: (planId: string) => void;
  /** Abre la ayuda por WhatsApp con el código escrito (T4); sin él (no hay número) no hay botón. */
  onHelp?: () => void;
}

/**
 * Detalle de una reserva (`FinalReservaDetalle`): la foto de 240 con el degradado y «Volver» de vidrio
 * fijo arriba; la hoja que la monta 28 (radio 28) con el estado (su color se funde en 300 ms al
 * cambiar, p. ej. al cancelar), el código, el título, la agencia, la tarjeta de datos (salida con su
 * cuenta regresiva, punto de encuentro, personas y total, pago y reembolso, y al final «¿Necesitas
 * ayuda con esta reserva?» si hay WhatsApp de ayuda), completar o verificar el pago si sigue
 * pendiente, el itinerario y la política. Debajo del scroll (no encima, para no tapar el
 * final), la barra «Ver plan» + «Cancelar» (o «Reseñar» / «Ya dejaste tu reseña» si ya viajó);
 * cancelada no hay barra.
 *
 * Si la agencia canceló la salida (T5, D-f), arriba de la tarjeta de datos va su aviso con el motivo y
 * la garantía del 100 %; la ayuda por WhatsApp pasa de la tarjeta al aviso (una sola vez).
 *
 * Como la ficha del plan: foto y hoja suben juntas; cuando la hoja llega a «Volver» aparece detrás una
 * barra con el fondo y el título (`PlanTopBar`) y los íconos de la barra de estado pasan de claros a
 * los del tema.
 */
export function BookingDetail({
  booking,
  canCancel,
  canReview,
  onBack,
  onCancel,
  onPay,
  onVerify,
  onReview,
  onSeePlan,
  onHelp,
}: BookingDetailProps) {
  const theme = useTheme();
  const p = theme.palette;
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const plan = booking.plan;
  const title = plan?.title ?? 'Plan';
  const agency = plan?.agency?.name ?? null;
  const planId = plan?.id ?? booking.planDate?.planId ?? null;
  const isPending = booking.status === BookingStatus.pendingPayment;
  const notice = agencyCancellationNotice(booking);
  const [barHeight, setBarHeight] = useState<number | null>(null);

  // El scroll se lee en el hilo de UI (como la ficha): React solo se entera al cruzar el umbral.
  const { metrics: topBar, scrollY, onScroll, photoOnTop, lightStatusBar } = useHeroTopBar(DETAIL_HERO_HEIGHT);

  const bar = detailBar({ booking, planId, canCancel, canReview, onCancel, onReview, onSeePlan });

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
        style={[styles.glass, { top: topBar.glassTop }]}
      />
      <PlanTopBar testID="booking-top-bar" title={title} scrollY={scrollY} metrics={topBar} reduceMotion={reduceMotion} solid={!photoOnTop} />
      <Animated.ScrollView testID="booking-detail-scroll" style={styles.flex} onScroll={onScroll} scrollEventThrottle={16}>
        <View testID="booking-detail-hero" style={styles.hero}>
          <BookingPhoto booking={booking} />
          <View
            testID="booking-detail-hero-gradient"
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[StyleSheet.absoluteFill, HERO_GRADIENT]}
          />
        </View>
        <View
          testID="booking-detail-sheet"
          style={[styles.sheet, { backgroundColor: p.background, paddingBottom: bar ? 24 : 24 + insets.bottom }]}
        >
          <View style={styles.heading}>
            <View style={styles.pills}>
              <DetailStatusPill status={bookingStatus(booking)} />
              <View testID="booking-detail-code" style={[styles.code, { backgroundColor: p.inverse }]}>
                <Text height={null} numberOfLines={1} style={[codeType, { color: p.onInverse }]}>
                  {booking.code}
                </Text>
              </View>
            </View>
            <Text accessibilityRole="header" style={[titleType, { color: p.ink }]}>
              {title}
            </Text>
            {agency !== null ? (
              <View style={styles.agency}>
                <Icon name="storefront" size={15} color={p.muted} style={styles.rowIcon} />
                <Text style={[agencyType, styles.shrink, { color: p.muted }]}>{agency}</Text>
              </View>
            ) : null}
          </View>
          {notice !== null ? (
            <AgencyCancellationNotice notice={notice} size="detail" testID="booking-detail-agency-cancellation" onHelp={onHelp} />
          ) : null}
          <BookingData booking={booking} onHelp={notice === null ? onHelp : undefined} />
          {isPending ? (
            <View testID="booking-detail-payment" style={styles.payment}>
              <Button size="medium" label="Completar pago" onPress={onPay} />
              <Button variant="text" label="Ya pagué, verificar" onPress={onVerify} />
            </View>
          ) : null}
          {plan !== null && plan.itinerary.length > 0 ? (
            // Todo el itinerario (sin «+ N pasos más»), por día y hora.
            <ConfirmedItinerary preview={itineraryPreview(plan.itinerary, plan.itinerary.length)} />
          ) : null}
          {plan !== null && plan.cancellationPolicy.length > 0 ? <CancellationPolicyCard text={plan.cancellationPolicy} /> : null}
        </View>
      </Animated.ScrollView>
      {bar ? (
        <BottomActionBar testID="booking-detail-bar" style={styles.bar} onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
          {bar}
        </BottomActionBar>
      ) : null}
      <SnackbarHost bottomOffset={bar && barHeight !== null ? barHeight + SNACKBAR_ABOVE_BAR : undefined} />
    </View>
  );
}

/**
 * Lo que va en la barra de abajo, o null si no va: cancelada, nada (el mockup la quita); si no, «Ver
 * plan» y al lado «Cancelar» (aún no sale), «Reseñar» (ya viajó) o «Ya dejaste tu reseña».
 */
function detailBar({
  booking,
  planId,
  canCancel,
  canReview,
  onCancel,
  onReview,
  onSeePlan,
}: {
  booking: Booking;
  planId: string | null;
  canCancel: boolean;
  canReview: boolean;
  onCancel: () => void;
  onReview: () => void;
  onSeePlan: (planId: string) => void;
}): ReactNode {
  if (booking.status === BookingStatus.cancelled) return null;
  const seePlan =
    planId !== null ? <Button variant="outline" size="medium" label="Ver plan" onPress={() => onSeePlan(planId)} style={styles.barButton} /> : null;
  let second: ReactNode = null;
  if (canCancel) {
    second = <Button variant="dangerOutline" size="medium" label="Cancelar" onPress={onCancel} style={styles.barButton} />;
  } else if (canReview) {
    second = <Button variant="tonal" size="medium" icon="star" label="Reseñar" onPress={onReview} style={styles.barButton} />;
  } else if (booking.hasReview) {
    second = <ReviewedNote />;
  }
  if (seePlan === null && second === null) return null;
  return (
    <>
      {seePlan}
      {second}
    </>
  );
}

function ReviewedNote() {
  const p = useTheme().palette;
  return (
    <View style={styles.reviewed}>
      <Text height={null} style={[reviewedType, { color: p.muted }]}>
        Ya dejaste tu reseña
      </Text>
    </View>
  );
}

/**
 * La píldora del estado (28, 12/800) con el color de su tono (`StatusPill`). Al cambiar de tono
 * (cancelar) el fondo y el texto se funden en 300 ms; con reduce motion, de una.
 */
function DetailStatusPill({ status }: { status: BookingStatusLabel }) {
  const p = useTheme().palette;
  const reduceMotion = useReduceMotion();
  const [background, content] = statusPillColors(status.tone, p);
  const progress = useSharedValue(1);
  const fromBackground = useSharedValue(background);
  const toBackground = useSharedValue(background);
  const fromContent = useSharedValue(content);
  const toContent = useSharedValue(content);

  useEffect(() => {
    if (toBackground.get() === background && toContent.get() === content) return;
    // Desde donde va ahora (el color de destino anterior) hasta el nuevo, en el mismo cuadro.
    fromBackground.set(toBackground.get());
    fromContent.set(toContent.get());
    toBackground.set(background);
    toContent.set(content);
    progress.set(0);
    progress.set(withTiming(1, timingConfig(Timings.statusColor, reduceMotion)));
  }, [background, content, reduceMotion, progress, fromBackground, toBackground, fromContent, toContent]);

  const boxStyle = useAnimatedStyle(() => ({ backgroundColor: mixColor(progress.get(), fromBackground.get(), toBackground.get()) }));
  const labelStyle = useAnimatedStyle(() => ({ color: mixColor(progress.get(), fromContent.get(), toContent.get()) }));

  return (
    <Animated.View testID="booking-detail-status" style={[styles.status, boxStyle]}>
      <Animated.Text numberOfLines={1} style={[pillType, labelStyle]}>
        {status.label}
      </Animated.Text>
    </Animated.View>
  );
}

/**
 * La tarjeta de datos (`FinalReservaDetalle`): la salida en 800 con «en 12 días» en la tinta secundaria, el
 * punto de encuentro (con «Cómo llegar» debajo si el plan tiene coordenadas), «2 personas,
 * $ 330.000», el pago («Nequi, ref. … (prueba)») y el reembolso
 * (si la agencia canceló la salida, la garantía va en su aviso y aquí no hay línea: `refundTone` es
 * null). Las filas que no aplican no se dibujan. Al final, la ayuda por WhatsApp (T4) si hay [onHelp].
 */
function BookingData({ booking, onHelp }: { booking: Booking; onHelp?: () => void }) {
  const p = useTheme().palette;
  const departure = departureText(booking);
  const remaining = countdown(booking);
  const meetingPoint = booking.plan?.meetingPoint ?? '';
  const coordinates = booking.plan?.meetingPointCoordinates ?? null;
  const payment = booking.payment;
  const refund = refundText(booking);
  const tone = refundTone(booking);
  return (
    <Card testID="booking-detail-data" variant="inner" style={styles.data}>
      {departure !== null ? (
        <DataRow icon="clock">
          {/* Salida y cuenta regresiva a 8, como el mockup; con letra grande se parten en dos líneas. */}
          <View style={styles.departure}>
            <Text style={[departureType, { color: p.ink }]}>{departure}</Text>
            {remaining !== null ? <Text style={[departureType, { color: p.inkSecondary }]}>{remaining}</Text> : null}
          </View>
        </DataRow>
      ) : null}
      {meetingPoint.length > 0 ? (
        <DataRow icon="map-pin">
          <Text style={[rowType, { color: p.body }]}>{meetingPoint}</Text>
          {coordinates !== null ? <DirectionsButton coordinates={coordinates} style={styles.directions} /> : null}
        </DataRow>
      ) : null}
      <DataRow icon="user">
        <Text style={[rowType, { color: p.body }]}>{noLineBreaks(`${travelersText(booking.pax)}, ${formatCOP(booking.totalAmount)}`)}</Text>
      </DataRow>
      {payment !== null ? (
        <Text style={[paymentType, styles.indented, { color: p.muted }]}>{payment.methodAndReference}</Text>
      ) : null}
      {refund !== null && tone !== null ? (
        <Text style={[refundType, styles.indented, { color: refundColor(tone, p) }]}>{refund}</Text>
      ) : null}
      {onHelp ? (
        <Button
          variant="text"
          icon="message-circle"
          label="¿Necesitas ayuda con esta reserva?"
          accessibilityLabel="¿Necesitas ayuda con esta reserva? Escríbenos por WhatsApp"
          accessibilityHint="Abre WhatsApp con tu código de reserva"
          onPress={onHelp}
          style={styles.help}
        />
      ) : null}
    </Card>
  );
}

function DataRow({ icon, children }: { icon: IconName; children: ReactNode }) {
  const p = useTheme().palette;
  return (
    <View style={styles.row}>
      <Icon name={icon} size={17} color={p.ink} style={styles.rowIcon} />
      <View style={styles.shrink}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  glass: { position: 'absolute', left: GLASS_INSET, zIndex: 2 },
  hero: { height: DETAIL_HERO_HEIGHT, overflow: 'hidden' },
  sheet: {
    marginTop: -SHEET_OVERLAP,
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    paddingTop: 22,
    paddingHorizontal: 16,
    gap: 16,
  },
  heading: { gap: 8 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  status: { height: 28, paddingHorizontal: 10, borderRadius: 14, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  code: { height: 28, paddingHorizontal: 10, borderRadius: 14, flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  agency: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  data: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  rowIcon: { marginTop: 1 },
  departure: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  shrink: { flex: 1, minWidth: 0 },
  indented: { paddingLeft: ROW_TEXT_INDENT },
  // El botón de texto trae 12 de relleno a cada lado: así su ícono queda alineado con los de las filas.
  help: { alignSelf: 'flex-start', marginLeft: -12 },
  // «Cómo llegar» bajo la dirección: su ícono alineado con el texto (el botón trae 12 de relleno).
  directions: { alignSelf: 'flex-start', marginLeft: -12 },
  payment: { alignItems: 'stretch', gap: 4 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barButton: { flex: 1, minHeight: 52 },
  reviewed: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
