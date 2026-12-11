import { BookingStatus, DiversoError, VerifiedPaymentStatus } from '@/core';
import { activePaymentStep, PAYMENT_STEP_LABELS, paymentSteps } from '@/features/checkout/model/payment-steps';

import { testPayment } from '../support/fake-payment-gateway';

/**
 * Los tres pasos de «Confirmando tu pago» (`FinalPago`): la reserva ya está creada al llegar al
 * resultado, así que el paso en curso sale de lo que se sabe del pago (verificando, aprobado,
 * pendiente) y, si el pago no siguió, no hay pasos que mostrar.
 */

const verifying = { loading: true, result: null, failure: null };

describe('activePaymentStep', () => {
  test('verificando: Wompi confirma el pago (el segundo)', () => {
    expect(activePaymentStep(verifying)).toBe(1);
  });

  test('verificando otra vez tras un «pendiente»: sigue en el segundo', () => {
    expect(activePaymentStep({ ...verifying, result: testPayment(VerifiedPaymentStatus.pending, BookingStatus.pendingPayment) })).toBe(1);
  });

  test('aprobado: el cupo queda confirmado (el tercero), aunque la verificación todavía no cierre', () => {
    const approved = testPayment(VerifiedPaymentStatus.approved);
    expect(activePaymentStep({ loading: false, result: approved, failure: null })).toBe(2);
    expect(activePaymentStep({ loading: true, result: approved, failure: null })).toBe(2);
  });

  test('pendiente tras los intentos: sigue esperando a Wompi', () => {
    const pending = testPayment(VerifiedPaymentStatus.pending, BookingStatus.pendingPayment);
    expect(activePaymentStep({ loading: false, result: pending, failure: null })).toBe(1);
  });

  test('rechazado, error de Wompi o sin poder verificar: sin pasos', () => {
    for (const status of [VerifiedPaymentStatus.rejected, VerifiedPaymentStatus.error]) {
      expect(activePaymentStep({ loading: false, result: testPayment(status, BookingStatus.pendingPayment), failure: null })).toBeNull();
    }
    expect(activePaymentStep({ loading: false, result: null, failure: new DiversoError('ERROR_RED') })).toBeNull();
  });
});

describe('paymentSteps', () => {
  test('los tres textos del mockup, en orden', () => {
    expect(PAYMENT_STEP_LABELS).toEqual(['Reserva creada, cupos retenidos', 'Wompi confirma el pago', 'Tu cupo queda confirmado']);
  });

  test('lo anterior al paso en curso está hecho y lo siguiente, por hacer', () => {
    expect(paymentSteps(1).map((s) => s.state)).toEqual(['done', 'active', 'upcoming']);
    expect(paymentSteps(2).map((s) => s.state)).toEqual(['done', 'done', 'active']);
    expect(paymentSteps(1).map((s) => s.label)).toEqual([...PAYMENT_STEP_LABELS]);
  });
});
