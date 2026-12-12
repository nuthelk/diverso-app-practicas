import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookingStatus, type Booking } from '@/core';
import { useDependencies } from '@/composition';
import { useOpenPayment } from '@/features/checkout/hooks/use-open-payment';
import { goTo } from '@/features/checkout/navigation/go-to';
import { SnackbarHost } from '@/features/shared/components/snackbar';
import { useTabBarClearance } from '@/features/shell/hooks/use-tab-bar-clearance';
import { openSupportChat } from '@/features/support/device/open-support-chat';
import { bookingHelpMessage } from '@/features/support/model/support-link';
import { useSupportWhatsApp } from '@/features/support/hooks/use-support-whatsapp';
import { AppRoutes } from '@/router';
import { Button, StatusMessage, Text } from '@/ui/components';
import { Appear, SegmentedControl, type AppearFrom } from '@/ui/components/motion';
import { TypeScale, useTheme } from '@/ui/theme';

import { useBookingActions } from '../hooks/booking-actions';
import { bookingTabOptions, type BookingTab } from '../model/booking-format';
import { BookingsSkeleton } from '../components/BookingsSkeleton';
import { BookingCard } from '../components/BookingCard';
import { preloadBooking, forgetPreloadedBooking, useOnReturn } from '../navigation/between-screens';
import { useBookingsViewModel } from '../view-models/useBookingsViewModel';

/** Del borde de arriba al título: los 54 del mockup menos sus 47 de barra de estado. */
const TITLE_TOP = 7;
/** Título → segmentado (106 − 54 − 36) y segmentado → lista (168 − 106 − 48). */
const TITLE_GAP = 16;
const LIST_GAP = 14;
/** Entre tarjetas (`gap: 14px`). */
const CARD_GAP = 14;

/**
 * Desde dónde entra la lista al cambiar de pestaña (`frsIn` / `frsIn2` de `FinalReservas`): se mueve
 * con el thumb, así que «Próximas» (a la izquierda) entra desde la derecha y «Historial», desde la
 * izquierda.
 */
export function listEntranceFrom(tab: BookingTab): AppearFrom {
  return tab === 'upcoming' ? 'right' : 'left';
}

/**
 * Pestaña «Reservas» (`FinalReservas`): «Mis reservas», el segmentado «Próximas (n) / Historial (n)»
 * fijo arriba y debajo la lista, que entra de costado al cambiar de pestaña (420 ms, 18 px; sin
 * movimiento con reduce motion). Acciones de pago, reseña y cancelación (la hoja `CancelBookingSheet`,
 * la misma del detalle). El estado vive en `useBookingsViewModel` (MVVM).
 *
 * Conserva su estado al cambiar de pestaña (el shell no la desmonta: keep-alive). Al volver del
 * detalle o de la reseña SOLO se recarga si informan cambios (el detalle, «hubo cambios»; la reseña,
 * «publicada»), y en segundo plano: la lista sigue montada (sin esqueleto) y no pierde el
 * desplazamiento. Ver `navigation/between-screens.ts`.
 *
 * Una reserva cuya salida canceló la agencia (T5) lleva en su tarjeta la ayuda por WhatsApp (T4), si
 * hay número: no tiene otra acción y el viajero puede querer preguntarle a Diverso.
 */
export function BookingsView() {
  const theme = useTheme();
  const p = theme.palette;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { bookings, gateway } = useDependencies();
  const vm = useBookingsViewModel({ bookings });
  const { openPayment, paymentModal } = useOpenPayment(gateway);
  const { cancelWithConfirmation, completePayment, cancelSheet } = useBookingActions(vm, openPayment);
  const onReturn = useOnReturn();
  const [tab, setTab] = useState<BookingTab>('upcoming');
  const { load, refresh } = vm;
  const tabBarClearance = useTabBarClearance();
  const supportWhatsApp = useSupportWhatsApp();

  useEffect(() => {
    void load();
  }, [load]);

  // De vuelta en la lista, la reserva que se adelantó al detalle ya no hace falta.
  useFocusEffect(useCallback(() => forgetPreloadedBooking(), []));

  const openDetail = (b: Booking) => {
    preloadBooking(b);
    onReturn(AppRoutes.bookingDetail(b.id), (changed) => {
      if (changed === true) void refresh();
    });
    router.push(AppRoutes.bookingDetail(b.id) as Href);
  };

  const openReview = (b: Booking) => {
    preloadBooking(b);
    onReturn(AppRoutes.review(b.id), (published) => {
      if (published === true) void refresh();
    });
    router.push(AppRoutes.review(b.id) as Href);
  };

  // La sección teñida de la pantalla: el primer viaje confirmado (`upcoming` va por fecha de salida).
  const nextTripId = vm.upcoming.find((b) => b.status === BookingStatus.confirmed)?.id ?? null;

  const renderList = (tabBookings: Booking[], isHistory: boolean) => (
    // La `key` re-monta la lista al cambiar de pestaña: así vuelve a entrar de costado.
    <Appear key={tab} testID="bookings-list-entrance" entrance="sideways" from={listEntranceFrom(tab)} style={styles.flex}>
      <FlatList
        testID="bookings-list"
        data={tabBookings}
        keyExtractor={(b) => b.id}
        contentContainerStyle={[styles.list, { paddingBottom: tabBarClearance }]}
        ItemSeparatorComponent={CardGap}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void load()} colors={[p.ink]} tintColor={p.ink} />}
        renderItem={({ item: b }) => {
          const isPending = b.status === BookingStatus.pendingPayment;
          return (
            <BookingCard
              booking={b}
              isHistory={isHistory}
              isNextTrip={!isHistory && b.id === nextTripId}
              onOpen={() => openDetail(b)}
              onReview={vm.canReview(b) ? () => openReview(b) : null}
              onPay={isPending ? () => void completePayment(b) : null}
              onVerify={isPending ? () => goTo(router, AppRoutes.paymentForBooking(b.id)) : null}
              onCancel={vm.canCancel(b) ? () => void cancelWithConfirmation(b) : null}
              onHelp={
                b.cancelledByAgency && supportWhatsApp !== null
                  ? () => void openSupportChat(supportWhatsApp, bookingHelpMessage(b))
                  : null
              }
            />
          );
        }}
      />
    </Appear>
  );

  let body: ReactNode;
  if (vm.loading) {
    body = <BookingsSkeleton />;
  } else if (vm.error !== null) {
    body = (
      <StatusMessage
        icon="wifi-off"
        title="Sin conexión"
        message={vm.error}
        action={<Button variant="tonal" size="medium" label="Reintentar" onPress={() => void load()} />}
      />
    );
  } else if (vm.bookings.length === 0) {
    body = (
      <StatusMessage
        icon="file-text"
        title="Aún no tienes reservas"
        message="Cuando reserves un plan, aquí verás tu código, la fecha y el itinerario."
      />
    );
  } else if (tab === 'upcoming' && vm.upcoming.length === 0) {
    // Sin viajes próximos: invita a ir a «Explorar» (pestaña que ya existe: `navigate`, no se
    // apila otra encima).
    body = (
      <StatusMessage
        icon="compass"
        title="Sin viajes próximos"
        message="¡Hora de explorar!"
        action={
          <Button variant="tonal" size="medium" label="Explorar planes" onPress={() => router.navigate(AppRoutes.explore as Href)} />
        }
      />
    );
  } else if (tab === 'upcoming') {
    body = renderList(vm.upcoming, false);
  } else if (vm.history.length === 0) {
    body = (
      <View style={styles.empty}>
        <Text style={[TypeScale.body, styles.centered, { color: p.muted }]}>Todavía no hay historial.</Text>
      </View>
    );
  } else {
    body = renderList(vm.history, true);
  }

  return (
    <View testID="screen-BookingsView" style={[styles.flex, { backgroundColor: p.background }]}>
      {/* Título + segmentado fuera del área de la lista: las tarjetas no pueden pasar por encima. */}
      <View style={[styles.header, { paddingTop: insets.top + TITLE_TOP }]}>
        <Text accessibilityRole="header" numberOfLines={1} style={[TypeScale.screenTitle, { color: p.ink }]}>
          Mis reservas
        </Text>
        <SegmentedControl
          testID="bookings-tabs"
          kind="tabs"
          options={bookingTabOptions(vm.upcoming.length, vm.history.length)}
          value={tab}
          onChange={setTab}
        />
      </View>
      <View style={styles.flex}>{body}</View>
      <SnackbarHost bottomOffset={tabBarClearance} />
      {cancelSheet}
      {paymentModal}
    </View>
  );
}

function CardGap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: LIST_GAP, gap: TITLE_GAP },
  // Abajo, la holgura de la barra flotante (`useTabBarClearance`).
  list: { paddingLeft: 16, paddingTop: 2, paddingRight: 16 },
  gap: { height: CARD_GAP },
  empty: { paddingTop: 120, paddingHorizontal: 20, alignItems: 'center' },
  centered: { textAlign: 'center' },
});
