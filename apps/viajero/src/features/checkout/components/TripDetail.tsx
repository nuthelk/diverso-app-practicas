import { StyleSheet, View } from 'react-native';

import { formatCOP, formatLongDate, noLineBreaks, type Booking } from '@/core';
import { DirectionsButton } from '@/features/shared/components/DirectionsButton';
import { Card, Icon, Text, type IconName } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import { paidWithLabel, travelersLabel } from '../model/confirmation-text';
import { font } from './checkout-type';

const titleType = font(17, '800', 22);
const rowType = font(14, '600');
const totalLabelType = font(15, '700');
const totalType = font(20, '800');
const paymentType = font(13, '600');
const protectedType = font(12, '700', 18);

/** La política de la agencia y la garantía de la salida cancelada (T5), con «100 %» sin partir. */
const PROTECTED_PURCHASE =
  'Compra protegida: reembolso según la política de cancelación, y del 100 % si la agencia cancela la salida.';

/**
 * Detalle de la reserva confirmada (`FinalConfirmacion`): el plan 17/800, la fecha, las personas y el
 * punto de encuentro con íconos en `ink` (con «Cómo llegar» debajo si el plan tiene coordenadas),
 * «Total pagado», «Pagado con Nequi, ref. … (prueba)» y «Compra protegida…» con el escudo.
 */
export function TripDetail({ booking }: { booking: Booking }) {
  const p = useTheme().palette;
  const plan = booking.plan;
  const date = booking.planDate?.date ?? null;
  const payment = booking.payment;
  const meetingPoint = plan?.meetingPoint ?? '';
  const coordinates = plan?.meetingPointCoordinates ?? null;
  return (
    <Card testID="trip-detail" variant="inner" style={styles.card}>
      <Text height={null} style={[titleType, { color: p.ink }]}>
        {plan?.title ?? 'Tu plan'}
      </Text>
      {date !== null ? <Row icon="calendar" text={formatLongDate(date)} /> : null}
      <Row icon="users" text={travelersLabel(booking.pax)} />
      {meetingPoint !== '' ? <Row icon="map-pin" text={meetingPoint} /> : null}
      {meetingPoint !== '' && coordinates !== null ? <DirectionsButton coordinates={coordinates} style={styles.directions} /> : null}
      <View style={[styles.divider, { backgroundColor: p.divider }]} />
      <View style={styles.total}>
        <Text height={null} style={[totalLabelType, { color: p.ink }]}>
          Total pagado
        </Text>
        <Text height={null} style={[totalType, { color: p.ink }]}>
          {noLineBreaks(formatCOP(booking.totalAmount))}
        </Text>
      </View>
      {payment !== null ? (
        <Text height={null} style={[paymentType, { color: p.muted }]}>
          {paidWithLabel(payment)}
        </Text>
      ) : null}
      <View style={styles.protected}>
        <Icon name="shield-check" size={15} color={p.inkSecondary} style={styles.protectedIcon} />
        <Text height={null} style={[protectedType, styles.flexible, { color: p.inkSecondary }]}>
          {PROTECTED_PURCHASE}
        </Text>
      </View>
    </Card>
  );
}

function Row({ icon, text }: { icon: IconName; text: string }) {
  const p = useTheme().palette;
  return (
    <View style={styles.row}>
      <Icon name={icon} size={17} color={p.ink} />
      <Text height={null} style={[rowType, styles.flexible, { color: p.body }]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flexible: { flex: 1, minWidth: 0 },
  // «Cómo llegar» bajo el punto de encuentro, alineado con su texto (ícono 17 + 8, menos los 12 de
  // relleno del botón); la tarjeta separa las filas 10, así que sube un poco para quedar con la dirección.
  directions: { alignSelf: 'flex-start', marginLeft: 13, marginTop: -8 },
  divider: { height: 1, marginVertical: 2 },
  total: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  protected: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  protectedIcon: { marginTop: 1 },
});
