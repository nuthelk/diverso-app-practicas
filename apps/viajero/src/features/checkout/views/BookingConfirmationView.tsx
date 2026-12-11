import { useRouter } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import { BookingStatus, noLineBreaks } from '@/core';
import { AppRoutes, useSafeBack } from '@/router';
import { Button, IconButton, StatusMessage } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import { goTo } from '../navigation/go-to';
import { useBookingConfirmationViewModel } from '../view-models/useBookingConfirmationViewModel';
import { BookingSuccessView } from './BookingSuccessView';

export interface BookingConfirmationViewProps {
  bookingId: string;
}

/**
 * `/reserva/:bookingId`: confirmación cargada del backend (`FinalConfirmacion`; entra con el pop del
 * check y los bloques escalonados). Si la reserva sigue pendiente de pago se manda a verificar el
 * pago; si está cancelada, lo dice.
 */
export function BookingConfirmationView({ bookingId }: BookingConfirmationViewProps) {
  const router = useRouter();
  const { bookings } = useDependencies();
  const vm = useBookingConfirmationViewModel({ bookings }, { bookingId });
  const goBack = useSafeBack(AppRoutes.bookings);

  useEffect(() => {
    void vm.load();
  }, []);

  const booking = vm.booking;
  const pendingPaymentId = !vm.loading && booking?.status === BookingStatus.pendingPayment ? booking.id : null;
  useEffect(() => {
    if (pendingPaymentId !== null) goTo(router, AppRoutes.paymentForBooking(pendingPaymentId));
  }, [pendingPaymentId, router]);

  const goToBookings = () => goTo(router, AppRoutes.bookings);
  const seeBookings = <Button variant="tonal" size="medium" label="Ver mis reservas" onPress={goToBookings} />;

  let content: ReactNode;
  if (vm.loading) {
    content = (
      <Frame onBack={goBack}>
        <Loading />
      </Frame>
    );
  } else if (vm.error !== null || booking === null) {
    content = (
      <Frame onBack={goBack}>
        <StatusMessage icon="wifi-off" title="No pudimos cargar la reserva" message={vm.error ?? ''} action={seeBookings} />
      </Frame>
    );
  } else {
    switch (booking.status) {
      case BookingStatus.confirmed:
      case BookingStatus.completed:
        content = <BookingSuccessView booking={booking} />;
        break;
      case BookingStatus.pendingPayment:
        content = (
          <Frame onBack={goBack}>
            <Loading />
          </Frame>
        );
        break;
      case BookingStatus.cancelled: {
        const refund = booking.refundLabel;
        content = (
          <Frame onBack={goBack}>
            <StatusMessage
              icon="calendar"
              title="Reserva cancelada"
              message={noLineBreaks(`La reserva ${booking.code} está cancelada.${refund === null ? '' : ` ${refund}.`}`)}
              action={seeBookings}
            />
          </Frame>
        );
        break;
      }
    }
  }
  return (
    <View testID="screen-BookingConfirmationView" style={styles.screen}>
      {content}
    </View>
  );
}

/**
 * Estados sin confirmación: solo «Volver» (sin historial, a Mis reservas), en la fila de 52 de
 * `ScreenHeader` y sin título, como la barra vacía de antes.
 */
function Frame({ children, onBack }: { children: ReactNode; onBack: () => void }) {
  const p = useTheme().palette;
  const top = useSafeAreaInsets().top;
  return (
    <View style={[styles.screen, { backgroundColor: p.background }]}>
      <View style={[styles.headerRow, { marginTop: top }]}>
        <IconButton icon="arrow-left" accessibilityLabel="Volver" onPress={onBack} />
      </View>
      {children}
    </View>
  );
}

function Loading() {
  const p = useTheme().palette;
  return (
    <View style={styles.center}>
      <ActivityIndicator testID="confirmation-loading" size="large" color={p.brand} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
