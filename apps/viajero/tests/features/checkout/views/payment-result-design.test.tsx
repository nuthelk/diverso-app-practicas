import { act, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { BookingStatus, VerifiedPaymentStatus } from '@/core';
import { PaymentResultView } from '@/features/checkout/views/PaymentResultView';
import { darkPalette, lightPalette, type ThemeMode } from '@/ui/theme';

import { createGate } from '../../../support/gate';
import { testDependencies } from '../../../support/test-dependencies';
import { resetFakeRouter } from '../../../support/fake-expo-router';
import { getAnimatedStyle, advanceTime } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderScreen } from '../../../support/render-screen';
import { testPayment, FakePaymentGateway } from '../support/fake-payment-gateway';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * Diseño de `/pago/resultado` (`FinalPago`, T12): el arco que gira alrededor del candado,
 * «Confirmando tu pago», la lista de 3 pasos con pulso en el activo y la nota de abajo. El paso en
 * curso sigue al estado del pago; con reduce motion el arco no gira y el pulso no late. Los estados
 * y las acciones (reintentar, verificar de nuevo, Mis reservas) los cubre `PaymentResultView.test`.
 */

const styleOf = (el: { props: Record<string, unknown> }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;
const rotation = (el: Parameters<typeof getAnimatedStyle>[0]) =>
  ((getAnimatedStyle(el).transform ?? []) as { rotate?: string }[]).find((t) => 'rotate' in t)?.rotate;
const opacityOf = (el: Parameters<typeof getAnimatedStyle>[0]) => getAnimatedStyle(el).opacity as number;

beforeEach(() => {
  resetFakeRouter();
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

/** Abre el resultado con la verificación retenida (sigue «confirmando») salvo que se suelte el [gate]. */
async function openVerifying({ mode = 'light', responses = [testPayment(VerifiedPaymentStatus.approved)] }: { mode?: ThemeMode; responses?: unknown[] } = {}) {
  const gateway = new FakePaymentGateway(responses);
  const gate = createGate();
  gateway.gate = gate;
  await renderScreen(<PaymentResultView transactionId="tx-1" bookingId={null} />, { mode, dependencies: testDependencies({ gateway }) });
  await act(async () => {});
  return { gateway, gate };
}

const step = (label: string) => screen.getByTestId(`payment-step-${label}`);

describe('verificando', () => {
  test('arco de la marca sobre la pista `border` alrededor del candado, en un círculo `surface`', async () => {
    await openVerifying();
    const spinner = screen.getByTestId('payment-spinner', { includeHiddenElements: true });
    expect(styleOf(spinner)).toMatchObject({ width: 112, height: 112 });
    expect(styleOf(screen.getByTestId('payment-spinner-track', { includeHiddenElements: true }))).toMatchObject({
      borderWidth: 6,
      borderColor: lightPalette.border,
      borderRadius: 53,
    });
    expect(styleOf(screen.getByTestId('payment-spinner-arc', { includeHiddenElements: true }))).toMatchObject({
      borderWidth: 6,
      borderTopColor: lightPalette.brand,
      borderRightColor: 'transparent',
    });
    expect(styleOf(screen.getByTestId('payment-spinner-center', { includeHiddenElements: true }))).toMatchObject({
      width: 76,
      height: 76,
      backgroundColor: lightPalette.surface,
    });
    expect(within(spinner).getByTestId('icon-lock', { includeHiddenElements: true })).toBeTruthy();
  });

  test('«Confirmando tu pago» 24/800/30 como encabezado, el mensaje 15/500/22 y la nota de abajo', async () => {
    await openVerifying();
    expect(styleOf(screen.getByRole('header', { name: 'Confirmando tu pago' }))).toMatchObject({
      fontSize: 24,
      lineHeight: 30,
      fontFamily: 'Manrope_800ExtraBold',
      letterSpacing: -0.48,
      color: lightPalette.ink,
    });
    const message = screen.getByText('Confirmando tu pago de prueba con Wompi…');
    expect(styleOf(message)).toMatchObject({ fontSize: 15, lineHeight: 22, fontFamily: 'Manrope_500Medium', color: lightPalette.body });
    expect(message.props.accessibilityLiveRegion).toBe('polite');
    expect(styleOf(screen.getByText('Cuando Wompi apruebe el pago pasas solo a la confirmación de tu reserva.'))).toMatchObject({
      fontSize: 13,
      lineHeight: 19,
      fontFamily: 'Manrope_600SemiBold',
      color: lightPalette.muted,
    });
  });

  test('los tres pasos: el primero hecho, el segundo en curso y el tercero por hacer', async () => {
    await openVerifying();
    expect(styleOf(screen.getByTestId('payment-steps'))).toMatchObject({ borderRadius: 24, padding: 18, backgroundColor: lightPalette.surface });
    expect(step('Reserva creada, cupos retenidos').props.accessibilityLabel).toBe('Reserva creada, cupos retenidos: hecho');
    expect(step('Wompi confirma el pago').props.accessibilityLabel).toBe('Wompi confirma el pago: en curso');
    expect(step('Tu cupo queda confirmado').props.accessibilityLabel).toBe('Tu cupo queda confirmado: por hacer');

    expect(styleOf(screen.getByTestId('payment-step-mark-done'))).toMatchObject({ width: 28, height: 28, backgroundColor: lightPalette.brand });
    expect(styleOf(screen.getByTestId('payment-step-mark-active'))).toMatchObject({ backgroundColor: lightPalette.mint });
    expect(styleOf(screen.getByTestId('payment-step-mark-upcoming'))).toMatchObject({ borderWidth: 2, borderColor: lightPalette.handle });
    expect(styleOf(screen.getByText('Wompi confirma el pago'))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_700Bold', color: lightPalette.ink });
    expect(styleOf(screen.getByText('Tu cupo queda confirmado'))).toMatchObject({ fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });
  });

  test('aprobado: el tercer paso queda en curso mientras va a la confirmación', async () => {
    const { gate } = await openVerifying();
    await act(async () => gate.resolve());
    expect(step('Wompi confirma el pago').props.accessibilityLabel).toBe('Wompi confirma el pago: hecho');
    expect(step('Tu cupo queda confirmado').props.accessibilityLabel).toBe('Tu cupo queda confirmado: en curso');
  });

  test('pendiente tras los intentos: «Pago pendiente», sin arco, con el segundo paso todavía en curso', async () => {
    const { gate } = await openVerifying({ responses: [testPayment(VerifiedPaymentStatus.pending, BookingStatus.pendingPayment)] });
    await act(async () => gate.resolve());
    for (let i = 0; i < 5; i++) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(3000);
      });
    }
    expect(screen.getByText('Pago pendiente')).toBeOnTheScreen();
    expect(screen.queryByTestId('payment-spinner', { includeHiddenElements: true })).toBeNull();
    expect(step('Wompi confirma el pago').props.accessibilityLabel).toBe('Wompi confirma el pago: en curso');
    expect(screen.getByRole('button', { name: 'Verificar de nuevo' })).toBeOnTheScreen();
  });

  test('rechazado: ni arco ni pasos', async () => {
    const { gate } = await openVerifying({ responses: [testPayment(VerifiedPaymentStatus.rejected, BookingStatus.pendingPayment)] });
    await act(async () => gate.resolve());
    expect(screen.getByText('El pago no se completó')).toBeOnTheScreen();
    expect(screen.queryByTestId('payment-spinner', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('payment-steps')).toBeNull();
  });

  test('oscuro: la tarjeta de los pasos y el arco con la paleta oscura', async () => {
    await openVerifying({ mode: 'dark' });
    expect(styleOf(screen.getByTestId('payment-steps'))).toMatchObject({ backgroundColor: darkPalette.surface, borderColor: darkPalette.border });
    expect(styleOf(screen.getByTestId('payment-spinner-arc', { includeHiddenElements: true }))).toMatchObject({
      borderTopColor: darkPalette.brand,
    });
  });
});

describe('movimiento', () => {
  test('el arco da una vuelta cada 1100 ms a velocidad constante (desde el cuarto del mockup) y el paso activo late', async () => {
    await openVerifying();
    const arc = screen.getByTestId('payment-spinner-arc', { includeHiddenElements: true });
    const pulse = screen.getByTestId('payment-step-mark-active');
    expect(rotation(arc)).toBe('45deg');
    expect(opacityOf(pulse)).toBeCloseTo(0.35, 2);

    // Un cuarto de vuelta en un cuarto del tiempo (lineal).
    await advanceTime(275);
    expect(parseFloat(rotation(arc)!)).toBeCloseTo(135, -1);
    // Medio pulso (800 ms) después ya llegó a 1.
    await advanceTime(525);
    expect(opacityOf(pulse)).toBeCloseTo(1, 1);
  });

  test('con reduce motion el arco no gira y el paso activo no late', async () => {
    enableReduceMotion();
    await openVerifying();
    await settleReduceMotion();
    await advanceTime(16);
    const arc = screen.getByTestId('payment-spinner-arc', { includeHiddenElements: true });
    const pulse = screen.getByTestId('payment-step-mark-active');
    await advanceTime(600);
    expect(rotation(arc)).toBe('45deg');
    expect(opacityOf(pulse)).toBe(1);
  });
});
