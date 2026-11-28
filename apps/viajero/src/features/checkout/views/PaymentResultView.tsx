import { useRouter, type Href } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import { BookingStatus, VerifiedPaymentStatus, type DiversoError, type VerifiedPayment } from '@/core';
import { AppRoutes, useSafeBack } from '@/router';
import { Button, ScreenHeader, StatusMessage, Text } from '@/ui/components';
import { TypeScale, useTheme } from '@/ui/theme';

import { font } from '../components/checkout-type';
import { PaymentSpinner } from '../components/PaymentSpinner';
import { PaymentStepList } from '../components/PaymentStepList';
import { goTo } from '../go-to';
import { activePaymentStep, paymentSteps, type PaymentStep } from '../payment-steps';
import { useOpenPayment } from '../useOpenPayment';
import { usePaymentResultViewModel, type PaymentResultViewModel } from '../view-models/usePaymentResultViewModel';

const messageType = font(15, '500', 22);
const noteType = font(13, '600', 19);
/** Aire bajo la nota del mockup (`bottom: 44px`), más la zona segura. */
const BOTTOM_AIR = 44;

export interface PaymentResultViewProps {
  /** `?id=`: transacción de Wompi (vuelta del checkout). */
  transactionId: string | null;
  /** `?reserva=`: «Ya pagué, verificar» de una reserva. */
  bookingId: string | null;
}

/**
 * `/pago/resultado` (`FinalPago`): destino de la redirección de Wompi (`?id=<transacción>`) o del
 * «Ya pagué, verificar» (`?reserva=<id>`). Verifica en el servidor (nunca da por pagado por la
 * redirección) y lleva a la confirmación (`/reserva/:id`) si el pago fue aprobado. Sin datos, a Mis
 * reservas. Mientras verifica: el arco que gira, «Confirmando tu pago» y los tres pasos con el
 * activo según el estado del pago (`activePaymentStep`).
 */
export function PaymentResultView({ transactionId, bookingId }: PaymentResultViewProps) {
  const p = useTheme().palette;
  const router = useRouter();
  const bottom = useSafeAreaInsets().bottom;
  const { gateway, profiles } = useDependencies();
  // Este mismo resultado, para volver aquí después de «Completa tus datos» (T17, OK-8).
  const here = transactionId !== null ? AppRoutes.paymentForTransaction(transactionId) : AppRoutes.paymentForBooking(bookingId ?? '');
  const vm = usePaymentResultViewModel(
    { gateway, profiles },
    { transactionId, bookingId, onMissingTravelerDetails: () => router.push(AppRoutes.travelerDetailsFrom(here) as Href) },
  );
  const { openPayment, paymentModal } = useOpenPayment(gateway);
  // La vuelta de Wompi abre esta pantalla en frío: sin historial, el back de Android va a Mis reservas.
  const goBack = useSafeBack(AppRoutes.bookings);

  useEffect(() => {
    // `addPostFrameCallback` de Dart: tras el primer pintado.
    if (vm.noData) goTo(router, AppRoutes.bookings);
    else void vm.verify();
  }, []);

  // El listener de Dart: aprobado y ya sin cargar → confirmación.
  const approvedBookingId = !vm.loading && vm.result?.status === VerifiedPaymentStatus.approved ? vm.result.bookingId : null;
  useEffect(() => {
    if (approvedBookingId !== null) goTo(router, AppRoutes.booking(approvedBookingId));
  }, [approvedBookingId, router]);

  return (
    <View testID="screen-PaymentResultView" style={[styles.screen, { backgroundColor: p.background }]}>
      <ScreenHeader title="Resultado del pago" onBack={goBack} />
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: BOTTOM_AIR + bottom }]}>
        <Content vm={vm} goToBookings={() => goTo(router, AppRoutes.bookings)} retry={(id) => void vm.retryPayment(id, openPayment)} />
      </ScrollView>
      {paymentModal}
    </View>
  );
}

function Content({
  vm,
  goToBookings,
  retry,
}: {
  vm: PaymentResultViewModel;
  goToBookings: () => void;
  retry: (bookingId: string) => void;
}) {
  const active = activePaymentStep(vm);
  const steps = active === null ? null : paymentSteps(active);
  if (vm.noData || vm.loading || vm.result?.status === VerifiedPaymentStatus.approved) {
    return (
      <Confirming
        message={
          vm.attempts > 1
            ? `Esperando a que Wompi confirme tu pago de prueba… (intento ${vm.attempts})`
            : 'Confirmando tu pago de prueba con Wompi…'
        }
        steps={steps ?? paymentSteps(1)}
      />
    );
  }
  if (vm.failure !== null) return <VerificationError failure={vm.failure} verify={() => void vm.verify()} goToBookings={goToBookings} />;
  return <NotApprovedResult r={vm.result!} vm={vm} steps={steps} goToBookings={goToBookings} retry={retry} />;
}

/**
 * «Confirmando tu pago» del mockup: el arco, el título y el mensaje arriba, los pasos y la nota de
 * abajo. Los huecos crecen hasta los del mockup (80 arriba, 96 entre el mensaje y los pasos) y se
 * achican en un teléfono bajo, donde la pantalla scrollea.
 */
function Confirming({ message, steps }: { message: string; steps: readonly PaymentStep[] }) {
  const p = useTheme().palette;
  return (
    <>
      <View style={styles.topSpace} />
      <View style={styles.hero}>
        <PaymentSpinner />
        <View style={styles.texts}>
          <Text accessibilityRole="header" height={null} style={[TypeScale.headline, styles.centered, { color: p.ink }]}>
            Confirmando tu pago
          </Text>
          <Text accessibilityLiveRegion="polite" height={null} style={[messageType, styles.centered, { color: p.body }]}>
            {message}
          </Text>
        </View>
      </View>
      <View style={styles.middleSpace} />
      <PaymentStepList steps={steps} />
      <View style={styles.bottomSpace} />
      <Text height={null} style={[noteType, styles.centered, styles.note, { color: p.muted }]}>
        Cuando Wompi apruebe el pago pasas solo a la confirmación de tu reserva.
      </Text>
    </>
  );
}

function VerificationError({
  failure,
  verify,
  goToBookings,
}: {
  failure: DiversoError;
  verify: () => void;
  goToBookings: () => void;
}) {
  const isFinal = failure.approvedLate || failure.code === 'MONTO_NO_COINCIDE';
  return (
    <View style={styles.result}>
      <StatusMessage
        icon={failure.approvedLate ? 'clock' : 'alert-circle'}
        title={failure.approvedLate ? 'Tu reserva había vencido' : 'No pudimos verificar el pago'}
        message={failure.userMessage}
        action={
          <Actions>
            {!isFinal ? <Button size="medium" icon="rotate-ccw" label="Reintentar" onPress={verify} /> : null}
            <SeeBookingsButton primary={isFinal} onPress={goToBookings} />
          </Actions>
        }
      />
    </View>
  );
}

function NotApprovedResult({
  r,
  vm,
  steps,
  goToBookings,
  retry,
}: {
  r: VerifiedPayment;
  vm: PaymentResultViewModel;
  steps: readonly PaymentStep[] | null;
  goToBookings: () => void;
  retry: (bookingId: string) => void;
}) {
  const isPending = r.status === VerifiedPaymentStatus.pending;
  const canRetry = !isPending && r.bookingStatus === BookingStatus.pendingPayment;
  const message = isPending
    ? 'Todavía no recibimos la confirmación de Wompi. Te avisaremos en Mis reservas cuando llegue.'
    : r.bookingStatus === BookingStatus.pendingPayment
      ? r.userMessage
      : `${r.userMessage} Tu reserva ya no está vigente; vuelve a reservar.`;
  return (
    <View style={styles.result}>
      <StatusMessage
        icon={isPending ? 'clock' : 'credit-card'}
        title={isPending ? 'Pago pendiente' : 'El pago no se completó'}
        message={message}
        details={vm.retryError}
        action={
          <Actions>
            {canRetry ? (
              <Button size="medium" label="Intentar de nuevo" loading={vm.retryingPayment} onPress={() => retry(r.bookingId)} />
            ) : null}
            {isPending ? <Button size="medium" icon="rotate-ccw" label="Verificar de nuevo" onPress={() => void vm.verify()} /> : null}
            <SeeBookingsButton primary={!canRetry && !isPending} onPress={goToBookings} />
          </Actions>
        }
      />
      {steps !== null ? <PaymentStepList steps={steps} /> : null}
    </View>
  );
}

function SeeBookingsButton({ primary, onPress }: { primary: boolean; onPress: () => void }) {
  return <Button size="medium" variant={primary ? 'primary' : 'text'} label="Ver mis reservas" onPress={onPress} />;
}

/** Botones apilados y centrados, cada uno con su ancho propio. */
function Actions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 16 },
  topSpace: { flexGrow: 1, minHeight: 24, maxHeight: 80 },
  middleSpace: { flexGrow: 1, minHeight: 28, maxHeight: 96 },
  bottomSpace: { flexGrow: 1, minHeight: 24 },
  hero: { alignItems: 'center', gap: 22, paddingHorizontal: 8 },
  texts: { gap: 8 },
  centered: { textAlign: 'center' },
  note: { paddingHorizontal: 8 },
  result: { flexGrow: 1, justifyContent: 'center', paddingVertical: 16, gap: 8 },
  actions: { alignItems: 'center', gap: 4 },
});
