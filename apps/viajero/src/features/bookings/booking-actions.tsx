import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import type { Booking, CancellationPreview } from '@/core';
import { PaymentOutcome, type OpenPayment } from '@/features/checkout/payment-outcome';
import { showSnackbar } from '@/features/shared/snackbar';
import { errorMessageFor } from '@/features/shared/error-message';

import { CancelBookingSheet } from './components/CancelBookingSheet';
import type { BookingActionsViewModel } from './view-models/useBookingActionsViewModel';

/** Aviso cuando el viajero cierra el WebView del pago sin terminar. */
export const PAYMENT_CLOSED_NOTICE = 'Cerraste el pago antes de terminar. Si ya pagaste, toca «Ya pagué, verificar».';

interface CancelRequest {
  code: string;
  preview: CancellationPreview;
  respond: (confirmed: boolean) => void;
}

/**
 * Acciones sobre una reserva compartidas por «Mis reservas» y el detalle (`acciones_reserva.dart`):
 * la parte con la hoja y los avisos (en Flutter, la que necesita el `BuildContext`); lo demás vive en
 * el view model.
 *
 * - Muestra como aviso flotante el `message` pendiente del view model y lo consume (`showSnackbar`).
 * - `cancelWithConfirmation(b)`: pide la vista previa; si llegó, abre la hoja `CancelBookingSheet`
 *   con el reembolso y, si el viajero confirma, cancela. Devuelve si confirmó (el resultado del
 *   servidor queda en el aviso).
 * - `completePayment(b)`: retoma el pago de una reserva pendiente con [openPayment] (`iniciarPago`).
 *
 * [cancelSheet] es lo que la pantalla debe pintar (el `showDialog` de Flutter): la MISMA hoja en la
 * lista y en el detalle. Su contenido queda montado mientras sale (la hoja anima la salida).
 */
export function useBookingActions(vm: BookingActionsViewModel, openPayment: OpenPayment) {
  const { message, clearMessage, cancellationPreview, cancel, notify } = vm;
  const [request, setRequest] = useState<CancelRequest | null>(null);
  const [open, setOpen] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (message === null) return;
    showSnackbar(message);
    clearMessage();
  }, [message, clearMessage]);

  const cancelWithConfirmation = useCallback(
    async (b: Booking): Promise<boolean> => {
      const preview = await cancellationPreview(b);
      if (preview === null || !mounted.current) return false;
      const confirmed = await new Promise<boolean>((respond) => {
        setRequest({ code: b.code, preview, respond });
        setOpen(true);
      });
      if (!confirmed) return false;
      await cancel(b);
      return true;
    },
    [cancellationPreview, cancel],
  );

  const completePayment = useCallback(
    async (b: Booking): Promise<void> => {
      try {
        if ((await openPayment(b.id)) === PaymentOutcome.closed) notify(PAYMENT_CLOSED_NOTICE);
      } catch (e) {
        notify(errorMessageFor(e));
      }
    },
    [openPayment, notify],
  );

  /** Responde una sola vez: un segundo toque mientras la hoja sale no vuelve a cancelar. */
  const answer = (confirmed: boolean) => {
    if (!open || request === null) return;
    setOpen(false);
    request.respond(confirmed);
  };

  const cancelSheet: ReactNode = request ? (
    <CancelBookingSheet
      visible={open}
      code={request.code}
      preview={request.preview}
      onKeep={() => answer(false)}
      onConfirm={() => answer(true)}
      onClosed={() => setRequest(null)}
    />
  ) : null;

  return { cancelWithConfirmation, completePayment, cancelSheet };
}
