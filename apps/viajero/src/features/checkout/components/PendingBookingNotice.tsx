import { StyleSheet, View } from 'react-native';

import { formatCOP, noLineBreaks, type Booking } from '@/core';
import { Button, Card, Icon, Text } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import { font } from './checkout-type';

const ICON = 36;
const textType = font(14, '600', 20);

/** «Ya tienes una reserva pendiente de pago para esta fecha (2 personas, $ 330.000). Vence a las 14:35.» */
export function pendingBookingText(booking: Booking): string {
  const expires = booking.expiresAt;
  const time = `${String(expires.getHours()).padStart(2, '0')}:${String(expires.getMinutes()).padStart(2, '0')}`;
  const travelers = `${booking.pax} ${booking.pax === 1 ? 'persona' : 'personas'}`;
  return (
    'Ya tienes una reserva pendiente de pago para esta fecha ' +
    `(${travelers}, ${formatCOP(booking.totalAmount)}). Vence a las ${time}.`
  );
}

/**
 * Aviso del checkout cuando el viajero ya tiene una reserva pendiente de pago para la fecha (sin
 * mockup; con las primitivas Niebla): tarjeta interna con el reloj sobre ámbar (el tono «Pendiente»)
 * y tres salidas: completarla (la principal), verificar un pago ya hecho o cancelarla y empezar de
 * nuevo. [busy] bloquea los tres botones.
 */
export function PendingBookingNotice({
  booking,
  busy,
  onComplete,
  onVerify,
  onCancel,
}: {
  booking: Booking;
  busy: boolean;
  onComplete: () => void;
  onVerify: () => void;
  onCancel: () => void;
}) {
  const p = useTheme().palette;
  return (
    <Card testID="pending-booking-notice" variant="inner" style={styles.card}>
      <View style={styles.row}>
        <View testID="pending-booking-icon" style={[styles.icon, { backgroundColor: p.warning }]}>
          <Icon name="clock" size={18} color={p.onWarning} />
        </View>
        <Text height={null} style={[textType, styles.text, { color: p.ink }]}>
          {noLineBreaks(pendingBookingText(booking))}
        </Text>
      </View>
      <View style={styles.buttons}>
        <Button size="medium" label="Completar pago" onPress={onComplete} disabled={busy} />
        <Button size="medium" variant="outline" label="Ya pagué, verificar" onPress={onVerify} disabled={busy} />
        <Button size="medium" variant="dangerOutline" label="Cancelar y empezar de nuevo" onPress={onCancel} disabled={busy} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  icon: { width: ICON, height: ICON, borderRadius: ICON / 2, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  buttons: { gap: 8 },
});
