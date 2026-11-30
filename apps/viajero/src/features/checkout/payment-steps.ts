import { VerifiedPaymentStatus, type DiversoError, type VerifiedPayment } from '@/core';

/** Los tres pasos de «Confirmando tu pago» (`FinalPago`), en orden. */
export const PAYMENT_STEP_LABELS = ['Reserva creada, cupos retenidos', 'Wompi confirma el pago', 'Tu cupo queda confirmado'] as const;

/** Índice del paso en curso (0, 1 o 2). */
export type PaymentStepIndex = 0 | 1 | 2;

/** Hecho, en curso (con pulso) o por hacer. */
export type PaymentStepState = 'done' | 'active' | 'upcoming';

export interface PaymentStep {
  label: (typeof PAYMENT_STEP_LABELS)[number];
  state: PaymentStepState;
}

/** Lo que el view model del resultado sabe del pago. */
export interface PaymentProgress {
  loading: boolean;
  result: VerifiedPayment | null;
  failure: DiversoError | null;
}

/**
 * Paso en curso según el estado del pago. Al llegar al resultado la reserva ya existe (el primero
 * siempre está hecho): mientras se le pregunta a Wompi, o si sigue pendiente, es el segundo; con el
 * pago aprobado, el tercero (la app ya va a la confirmación). Null si el pago no siguió (rechazado,
 * error de Wompi o no se pudo verificar): no hay pasos que mostrar.
 */
export function activePaymentStep({ loading, result, failure }: PaymentProgress): PaymentStepIndex | null {
  if (result?.status === VerifiedPaymentStatus.approved) return 2;
  if (loading) return 1;
  if (failure !== null) return null;
  if (result === null || result.status === VerifiedPaymentStatus.pending) return 1;
  return null;
}

/** Los tres pasos con su estado: lo anterior a [active] hecho, [active] en curso y lo demás por hacer. */
export function paymentSteps(active: PaymentStepIndex): PaymentStep[] {
  return PAYMENT_STEP_LABELS.map((label, i) => ({
    label,
    state: i < active ? 'done' : i === active ? 'active' : 'upcoming',
  }));
}
