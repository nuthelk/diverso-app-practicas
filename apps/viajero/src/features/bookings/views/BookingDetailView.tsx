import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Booking } from '@/core';
import { useDependencies } from '@/composition';
import { goTo } from '@/features/checkout/go-to';
import { useOpenPayment } from '@/features/checkout/useOpenPayment';
import { openPlan } from '@/features/plan/open-plan';
import { SnackbarHost } from '@/features/shared/snackbar';
import { openSupportChat } from '@/features/support/open-support-chat';
import { bookingHelpMessage } from '@/features/support/support-link';
import { useSupportWhatsApp } from '@/features/support/use-support-whatsapp';
import { AppRoutes, useSafeBack } from '@/router';
import { Button, IconButton, Skeleton, StatusMessage } from '@/ui/components';
import { Radii, useTheme } from '@/ui/theme';

import { useBookingActions } from '../booking-actions';
import { BookingDetail, DETAIL_HERO_HEIGHT } from '../components/BookingDetail';
import { preloadBooking, returnResult, preloadedBooking, useOnReturn } from '../between-screens';
import { useBookingDetailViewModel } from '../view-models/useBookingDetailViewModel';

export interface BookingDetailViewProps {
  bookingId: string;
}

/**
 * `/reservas/:bookingId` (`FinalReservaDetalle`, `ReservaDetalleView`): detalle de una reserva propia
 * (estado, salida, punto de encuentro, pago, itinerario, política y acciones). Si «Mis reservas»
 * adelantó la reserva se pinta de inmediato; sin ella (recarga en web, enlace directo) se carga por id.
 * «Cancelar» abre la MISMA hoja que la lista (`useBookingActions`); «Ver plan» abre la ficha con
 * `openPlan`, sin origen (no hay tarjeta desde la que crecer: entra con la animación por defecto).
 * «¿Necesitas ayuda con esta reserva?» abre WhatsApp con el código escrito (T4), solo si hay número.
 *
 * «Resultado al volver» (el `pop(cambio)` de Flutter): en cuanto hay un cambio (cancelación,
 * aunque el servidor la rechace; pago; reseña) se deja `true` para la lista con
 * `returnResult`; así vale también para el gesto atrás de iOS. El botón atrás de Android
 * (el `PopScope(canPop: false)`) pasa por el mismo «Volver»: sin pantalla previa lleva a «Mis
 * reservas» en vez de salir de la app.
 */
export function BookingDetailView({ bookingId }: BookingDetailViewProps) {
  const router = useRouter();
  const { bookings, gateway } = useDependencies();
  const initial = useRef(preloadedBooking(bookingId)).current;
  const vm = useBookingDetailViewModel({ bookings, bookingId, initial });
  const { openPayment, paymentModal } = useOpenPayment(gateway);
  const { cancelWithConfirmation, completePayment, cancelSheet } = useBookingActions(vm, openPayment);
  const onReturn = useOnReturn();
  const supportWhatsApp = useSupportWhatsApp();
  const { load, changed, paymentAttempted, reviewPublished } = vm;
  const mounted = useRef(true);
  const ownRoute = AppRoutes.bookingDetail(bookingId);

  useEffect(() => {
    mounted.current = true;
    if (initial === null) void load();
    return () => {
      mounted.current = false;
    };
    // Solo al montar (el `initState` de Flutter).
  }, []);

  useEffect(() => {
    if (changed) returnResult(ownRoute, true);
  }, [changed, ownRoute]);

  const goBack = useSafeBack(AppRoutes.bookings);

  const pay = async (b: Booking) => {
    await completePayment(b);
    if (mounted.current) await paymentAttempted();
  };

  const openReview = (b: Booking) => {
    preloadBooking(b);
    onReturn(AppRoutes.review(b.id), (reviewed) => {
      if (reviewed === true) reviewPublished();
    });
    router.push(AppRoutes.review(b.id) as Href);
  };

  const b = vm.booking;
  if (b !== null) {
    return (
      <View testID="screen-BookingDetailView" style={styles.flex}>
        <BookingDetail
          booking={b}
          canCancel={vm.canCancel(b)}
          canReview={vm.canReview(b)}
          onBack={goBack}
          onCancel={() => void cancelWithConfirmation(b)}
          onPay={() => void pay(b)}
          onVerify={() => goTo(router, AppRoutes.paymentForBooking(b.id))}
          onReview={() => openReview(b)}
          onSeePlan={(planId) => openPlan(router, planId)}
          onHelp={supportWhatsApp !== null ? () => void openSupportChat(supportWhatsApp, bookingHelpMessage(b)) : undefined}
        />
        {cancelSheet}
        {paymentModal}
      </View>
    );
  }
  if (vm.error !== null) {
    return (
      <Frame onBack={goBack}>
        <StatusMessage
          icon="wifi-off"
          title="No pudimos cargar la reserva"
          message={vm.error}
          action={<Button variant="tonal" size="medium" label="Reintentar" onPress={() => void load()} />}
        />
      </Frame>
    );
  }
  return (
    <Frame onBack={goBack}>
      <DetailSkeleton />
    </Frame>
  );
}

/** Marco de las pantallas sin reserva (cargando / error): solo «Volver» en la fila de 52. */
function Frame({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  const p = useTheme().palette;
  const top = useSafeAreaInsets().top;
  return (
    <View testID="screen-BookingDetailView" style={[styles.flex, { backgroundColor: p.background }]}>
      <View style={[styles.frameRow, { marginTop: top }]}>
        <IconButton icon="arrow-left" accessibilityLabel="Volver" onPress={onBack} />
      </View>
      <View style={styles.flex}>{children}</View>
      <SnackbarHost />
    </View>
  );
}

/** Marcador mientras carga: la foto de 240 y la hoja encima con sus primeras líneas. */
function DetailSkeleton() {
  const p = useTheme().palette;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Skeleton height={DETAIL_HERO_HEIGHT - 52} radius={0} />
      <View style={[styles.skeletonSheet, { backgroundColor: p.background }]}>
        <Skeleton width={180} height={28} radius={14} />
        <Skeleton width={280} height={24} radius={8} />
        <Skeleton height={140} radius={Radii.innerCard} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  frameRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  skeletonSheet: {
    marginTop: -28,
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    paddingTop: 22,
    paddingHorizontal: 16,
    gap: 12,
  },
});
