import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { formatCOP, noLineBreaks, type Booking } from '@/core';
import { Button, Icon, StatusPill, Text } from '@/ui/components';
import { ON_PHOTO } from '@/ui/components/plan';
import {
  manropeFamily,
  pressScaleFor,
  Radii,
  timingConfig,
  Timings,
  tracking,
  TypeScale,
  useReduceMotion,
  useTheme,
  type Palette,
  type TypeStyle,
} from '@/ui/theme';

import {
  agencyCancellationNotice,
  bookingAccessibilityLabel,
  bookingStatus,
  countdown,
  dateBox,
  departureText,
  refundText,
  refundTone,
  travelersText,
  type RefundTone,
} from '../model/booking-format';
import { AgencyCancellationNotice } from './AgencyCancellationNotice';
import { BookingPhoto } from './BookingPhoto';

/** Alto de la foto (`FinalReservas`). */
const PHOTO_HEIGHT = 118;
/**
 * En el historial se apaga la foto y no la tarjeta (el mockup la ponía entera al 85 %): encima del
 * texto, la opacidad bajaba `muted` de 4,5:1.
 */
const HISTORY_PHOTO_OPACITY = 0.7;

const type = (fontSize: number, weight: '600' | '700' | '800', lineHeight?: number, letterSpacing = 0): TypeStyle => ({
  fontSize,
  fontFamily: manropeFamily(weight),
  ...(lineHeight === undefined ? null : { lineHeight }),
  letterSpacing,
});
const dayType = type(19, '800', 20);
const monthType = type(11, '800');
const codeType = type(12, '700', undefined, tracking(0.02, 12));
const departureType = type(13, '700');
const refundType = type(12, '700');
const paxType = type(12, '600');
const totalType = type(16, '800');
const reviewedType = type(13, '700');

/** Color de la línea de reembolso: la tinta secundaria si se devuelve, rojo si no. */
export function refundColor(tone: RefundTone, p: Palette): string {
  return tone === 'positive' ? p.inkSecondary : p.danger;
}

export interface BookingCardProps {
  booking: Booking;
  onOpen: () => void;
  /** Historial: la foto va apagada. */
  isHistory?: boolean;
  /** El próximo viaje confirmado: la sección teñida (`mint`) de la pantalla. */
  isNextTrip?: boolean;
  onReview?: (() => void) | null;
  onCancel?: (() => void) | null;
  onPay?: (() => void) | null;
  onVerify?: (() => void) | null;
  /** Ayuda por WhatsApp (T4): la lista la pasa en una reserva cuya salida canceló la agencia, si hay número. */
  onHelp?: (() => void) | null;
}

/**
 * Tarjeta de una reserva (`FinalReservas`): foto de 118 con la caja día/MES, el estado y el código;
 * el título, la agencia, «mié 2 dic, 09:00 en 6 días» y el reembolso; un pie con personas y total y
 * las acciones («Reseñar» en gris, «Ya dejaste tu reseña», «Cancelar» con contorno rojo; si falta
 * pagar, «Ya pagué, verificar» y «Completar pago» debajo). En el historial la foto va apagada; el próximo
 * viaje confirmado va en `mint`.
 *
 * La parte de arriba es UN botón que, al presionarlo, achica la tarjeta ENTERA a .985 (como el
 * `:active` del mockup); su nombre resume la tarjeta (`bookingAccessibilityLabel`: el lector no lee
 * los textos de adentro). Las acciones quedan FUERA de él: en RN un botón dentro de otro elemento
 * accesible no se puede enfocar con el lector de pantalla. «Cancelar» dice qué reserva cancela
 * («Cancelar la reserva DIV-FUT02»): en la lista hay varios.
 *
 * Si la agencia canceló la salida (T5, D-f), en vez de la línea de reembolso va el aviso con el motivo
 * y la garantía, y en el pie, si hay WhatsApp, «¿Necesitas ayuda con esta reserva?» (con el código en
 * su nombre accesible, como «Cancelar»).
 */
export function BookingCard({
  booking,
  onOpen,
  isHistory = false,
  isNextTrip = false,
  onReview,
  onCancel,
  onPay,
  onVerify,
  onHelp,
}: BookingCardProps) {
  const theme = useTheme();
  const p = theme.palette;
  const reduceMotion = useReduceMotion();
  const scale = useSharedValue(1);
  const pressConfig = timingConfig(Timings.pressCard, reduceMotion);
  const pressedScale = pressScaleFor('list', reduceMotion);
  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const id = booking.id;
  const agency = booking.plan?.agency?.name ?? null;
  const departure = departureText(booking);
  const remaining = countdown(booking);
  const refund = refundText(booking);
  const tone = refundTone(booking);
  const status = bookingStatus(booking);
  const box = dateBox(booking);
  const notice = agencyCancellationNotice(booking);
  const hasPayment = !!onPay || !!onVerify;

  return (
    <Animated.View
      testID={`booking-card-${id}`}
      style={[
        styles.card,
        isNextTrip ? { backgroundColor: p.mint, borderColor: p.mintBorder } : { backgroundColor: p.surface, borderColor: p.border },
        scaleStyle,
      ]}
    >
      <Pressable
        onPress={onOpen}
        onPressIn={() => scale.set(withTiming(pressedScale, pressConfig))}
        onPressOut={() => scale.set(withTiming(1, pressConfig))}
        accessibilityRole="button"
        accessibilityLabel={bookingAccessibilityLabel(booking)}
      >
        <View testID="booking-header" style={styles.photo}>
          <View testID="booking-photo-frame" style={[StyleSheet.absoluteFill, { opacity: isHistory ? HISTORY_PHOTO_OPACITY : 1 }]}>
            <BookingPhoto booking={booking} />
          </View>
          {box !== null ? (
            <View testID="date-badge" style={[styles.dateBox, { backgroundColor: p.surface }]}>
              <Text height={null} style={[dayType, { color: p.ink }]}>
                {box.day}
              </Text>
              <Text height={null} style={[monthType, { color: p.muted }]}>
                {box.month}
              </Text>
            </View>
          ) : null}
          <StatusPill testID="booking-status" tone={status.tone} label={status.label} style={styles.status} />
          <View testID="booking-code" style={[styles.code, { backgroundColor: p.photoBadge }]}>
            <Text height={null} numberOfLines={1} style={[codeType, { color: ON_PHOTO }]}>
              {booking.code}
            </Text>
          </View>
        </View>
        <View style={styles.body}>
          <Text numberOfLines={2} ellipsizeMode="tail" style={[TypeScale.cardTitle, { color: p.ink }]}>
            {booking.plan?.title ?? 'Plan'}
          </Text>
          {agency !== null ? (
            <View style={styles.row}>
              <Icon name="storefront" size={14} color={p.muted} />
              <Text height={null} numberOfLines={1} ellipsizeMode="tail" style={[TypeScale.meta, styles.shrink, { color: p.muted }]}>
                {agency}
              </Text>
            </View>
          ) : null}
          {departure !== null ? (
            <View testID={`booking-departure-${id}`} style={[styles.row, styles.departure]}>
              <Icon name="clock" size={14} color={p.ink} />
              <Text height={null} style={[departureType, { color: p.ink }]}>
                {departure}
              </Text>
              {remaining !== null ? (
                <Text height={null} style={[departureType, { color: p.inkSecondary }]}>
                  {remaining}
                </Text>
              ) : null}
            </View>
          ) : null}
          {notice !== null ? (
            <AgencyCancellationNotice notice={notice} size="card" testID={`agency-cancellation-${id}`} />
          ) : refund !== null && tone !== null ? (
            <Text height={null} style={[refundType, { color: refundColor(tone, p) }]}>
              {refund}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <View testID={`booking-footer-${id}`} style={[styles.footer, { borderTopColor: isNextTrip ? p.mintBorder : p.divider }]}>
        <View testID={`booking-footer-row-${id}`} style={styles.footerRow}>
          <View style={styles.amount}>
            <Text height={null} style={[paxType, { color: p.muted }]}>
              {travelersText(booking.pax)}
            </Text>
            <Text height={null} style={[totalType, { color: p.ink }]}>
              {noLineBreaks(formatCOP(booking.totalAmount))}
            </Text>
          </View>
          <View style={styles.actions}>
            {onReview ? <Button variant="tonal" size="small" icon="star" label="Reseñar" onPress={onReview} /> : null}
            {!onReview && booking.hasReview ? (
              <Text height={null} style={[reviewedType, styles.reviewed, { color: p.muted }]}>
                Ya dejaste tu reseña
              </Text>
            ) : null}
            {onCancel ? (
              <Button
                variant="dangerOutline"
                size="small"
                label="Cancelar"
                accessibilityLabel={`Cancelar la reserva ${booking.code}`}
                onPress={onCancel}
              />
            ) : null}
          </View>
        </View>
        {hasPayment ? (
          <View style={styles.paymentRow}>
            {onVerify ? <Button variant="text" size="small" label="Ya pagué, verificar" onPress={onVerify} /> : null}
            {onPay ? <Button size="small" label="Completar pago" onPress={onPay} /> : null}
          </View>
        ) : null}
        {onHelp ? (
          <View style={styles.paymentRow}>
            <Button
              variant="text"
              size="small"
              icon="message-circle"
              label="¿Necesitas ayuda con esta reserva?"
              accessibilityLabel={`¿Necesitas ayuda con esta reserva? Escríbenos por WhatsApp sobre la reserva ${booking.code}`}
              accessibilityHint="Abre WhatsApp con tu código de reserva"
              onPress={onHelp}
            />
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: Radii.listCard, overflow: 'hidden' },
  photo: { height: PHOTO_HEIGHT, overflow: 'hidden' },
  dateBox: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 48,
    height: 52,
    borderRadius: Radii.badge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: { position: 'absolute', top: 10, right: 10 },
  code: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '70%',
  },
  body: { gap: 6, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // Se parte en dos líneas con letra muy grande en vez de desbordar.
  departure: { gap: 8, flexWrap: 'wrap', rowGap: 2 },
  shrink: { flexShrink: 1 },
  footer: { borderTopWidth: 1, paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 16, gap: 6 },
  footerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, rowGap: 6 },
  amount: { flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginLeft: 'auto' },
  reviewed: { paddingHorizontal: 8, lineHeight: 40 },
  paymentRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
});
