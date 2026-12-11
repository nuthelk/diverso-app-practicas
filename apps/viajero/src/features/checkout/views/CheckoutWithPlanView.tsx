import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDependencies } from '@/composition';
import type { Plan, PlanDate } from '@/core';
import { AppRoutes } from '@/router';
import { Button, ScreenHeader } from '@/ui/components';
import { useReduceMotion, useTheme } from '@/ui/theme';

import { CheckoutFrame, DateUnavailable } from '../components/CheckoutFrame';
import { CompanionsSection } from '../components/CompanionsSection';
import { PaymentErrorNotice } from '../components/PaymentErrorNotice';
import { PayBar } from '../components/PayBar';
import { WompiPaymentCard } from '../components/WompiPaymentCard';
import { PendingBookingNotice } from '../components/PendingBookingNotice';
import { PaymentSummary } from '../components/PaymentSummary';
import { PlanSummary } from '../components/PlanSummary';
import { TravelersPicker } from '../components/TravelersPicker';
import { goTo } from '../navigation/go-to';
import { useOpenPayment } from '../hooks/use-open-payment';
import { MAX_TRAVELERS, PENDING_BOOKING, useCheckoutViewModel } from '../view-models/useCheckoutViewModel';

/**
 * Checkout (`FinalCheckout`): «Volver» + «Confirmar y pagar» y, en el scroll, el resumen del plan,
 * «Personas», «Pago» con Wompi (modo prueba) y «Resumen»; la barra con el total y «Pagar con Wompi»
 * va debajo del scroll. El estado vive en `useCheckoutViewModel` (MVVM): todo pago, también
 * «Completar pago» del aviso de la pendiente, entra por `vm.pay` (OK-8). Si faltan los datos del
 * viajero, `pay` lleva a «Completa tus datos» con `desde` = este checkout; al guardar se vuelve a
 * ESTA pantalla (sigue en la pila debajo, con las personas elegidas).
 *
 * Con más de una persona, «Tus acompañantes» (un formulario por acompañante y la declaración) va entre
 * «Personas» y «Pago»: `pay` no reserva hasta que estén completos, y si faltan lleva la pantalla ahí.
 *
 * Si la agencia canceló la salida mientras el viajero estaba aquí (`create_booking` → FECHA_CANCELADA,
 * T5), el formulario se cambia por «Fecha no disponible» con el motivo, y «Ver fechas del plan» lleva a
 * la ficha recargada (`goTo`): la que quedó debajo todavía ofrecería la fecha cancelada.
 */
export function CheckoutWithPlanView({ plan, planDate, onBack }: { plan: Plan; planDate: PlanDate; onBack: () => void }) {
  const p = useTheme().palette;
  const router = useRouter();
  const { bookings, gateway, profiles } = useDependencies();
  const vm = useCheckoutViewModel(
    { bookings, profiles },
    {
      departure: planDate.date,
      onMissingTravelerDetails: () =>
        router.push(AppRoutes.travelerDetailsFrom(AppRoutes.checkout(plan.id, planDate.id)) as Href),
    },
  );
  const { openPayment, paymentModal } = useOpenPayment(gateway);
  const reduceMotion = useReduceMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  /** Dónde empieza «Tus acompañantes» dentro del scroll (para llevar ahí si faltan datos). */
  const companionsTop = useRef(0);
  const companionAttempts = vm.companions.attempts;

  useEffect(() => {
    void vm.loadPending(planDate);
    // Solo al abrir el checkout (`initState`).
  }, []);

  useEffect(() => {
    // Un intento de pagar con acompañantes incompletos: se baja a sus formularios, donde están los avisos.
    if (companionAttempts > 0) scroll.current?.scrollTo({ y: Math.max(companionsTop.current - 8, 0), animated: !reduceMotion });
  }, [companionAttempts]);

  /** Respaldo si la redirección no llegó: el servidor consulta a Wompi por la reserva. */
  const alreadyPaid = (bookingId: string) => goTo(router, AppRoutes.paymentForBooking(bookingId));

  const { pending, error, bookingId } = vm;
  if (vm.dateCancelled) {
    return (
      <CheckoutFrame onBack={onBack}>
        <DateUnavailable message={error ?? ''} onSeeDates={() => goTo(router, AppRoutes.plan(plan.id))} />
      </CheckoutFrame>
    );
  }
  return (
    <View testID="screen-CheckoutView" style={[styles.screen, { backgroundColor: p.background }]}>
      <ScreenHeader title="Confirmar y pagar" onBack={onBack} />
      <ScrollView
        ref={scroll}
        testID="checkout-scroll"
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Reserva pendiente de esta fecha (p. ej. volvió atrás desde Wompi). */}
        {pending !== null ? (
          <PendingBookingNotice
            booking={pending}
            busy={vm.processing}
            onComplete={() => void vm.pay(PENDING_BOOKING, openPayment)}
            onVerify={() => alreadyPaid(pending.id)}
            onCancel={() => void vm.cancelPending()}
          />
        ) : null}
        <PlanSummary plan={plan} planDate={planDate} />
        <TravelersPicker
          pax={vm.pax}
          availableSpots={planDate.availableSpots}
          maxTravelers={MAX_TRAVELERS}
          canRemove={vm.canRemoveTraveler}
          canAdd={vm.canAddTraveler(planDate.availableSpots)}
          onChange={vm.setPax}
        />
        {vm.companions.count > 0 ? (
          <CompanionsSection
            companions={vm.companions}
            onLayout={(event) => {
              companionsTop.current = event.nativeEvent.layout.y;
            }}
          />
        ) : null}
        <WompiPaymentCard />
        <PaymentSummary pricePerPerson={plan.priceCop} pax={vm.pax} total={vm.total(plan)} />
        {error !== null ? <PaymentErrorNotice message={error} /> : null}
        {bookingId !== null ? (
          <Button
            variant="outline"
            size="medium"
            icon="rotate-ccw"
            label="Ya pagué, verificar"
            disabled={vm.processing}
            onPress={() => alreadyPaid(bookingId)}
          />
        ) : null}
      </ScrollView>
      <PayBar
        total={vm.total(plan)}
        pax={vm.pax}
        processing={vm.processing}
        onPay={vm.canPay ? () => void vm.pay(planDate, openPayment) : null}
      />
      {paymentModal}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // `padding: 4px 16px 24px` y `gap: 16px` del mockup, que empieza 8 debajo de la cabecera.
  content: { paddingTop: 12, paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
});
