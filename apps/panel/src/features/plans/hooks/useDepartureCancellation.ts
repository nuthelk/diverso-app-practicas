import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import { cancelDeparture, departureCancellationPreview } from '../api/plans.api';
import {
  RESULT_TOAST_MS,
  resultToast,
  validateReason,
  type CancellationPreview,
} from '../model/departure-cancellation';

export type PreviewState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; preview: CancellationPreview };

/**
 * El diálogo «Cancelar salida»: carga la vista previa, guarda el motivo y confirma UNA vez. Al terminar avisa con el
 * toast del resultado y pide `onCancelled` (quien lo usa cierra y recarga); si el servidor lo rechaza deja el motivo
 * en `error` y el diálogo sigue abierto para intentarlo de nuevo (reintentar es seguro: la función es idempotente).
 */
export function useDepartureCancellation(
  planDateId: string,
  onCancelled: () => void,
): {
  preview: PreviewState;
  reloadPreview: () => void;
  reason: string;
  setReason: (reason: string) => void;
  /** Por qué el motivo no sirve, solo después de salir del campo (mientras se escribe manda el contador). */
  reasonError: string | undefined;
  touchReason: () => void;
  canSubmit: boolean;
  submitting: boolean;
  error: string;
  submit: () => Promise<void>;
} {
  const [preview, setPreview] = useState<PreviewState>({ status: 'loading' });
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  // Un doble clic no cancela dos veces: el estado tarda un dibujo en deshabilitar el botón.
  const submittingRef = useRef(false);
  // Número de la carga más reciente: la respuesta de una carga anterior (o llegada tras desmontar) se ignora.
  const latest = useRef(0);

  const reloadPreview = useCallback(async () => {
    const thisLoad = ++latest.current;
    setPreview({ status: 'loading' });
    try {
      const data = await departureCancellationPreview(planDateId);
      if (thisLoad === latest.current) setPreview({ status: 'ready', preview: data });
    } catch (e) {
      if (thisLoad === latest.current) setPreview({ status: 'error', message: errorMessage(e) });
    }
  }, [planDateId]);

  useEffect(() => {
    reloadPreview();
    return () => {
      latest.current++;
    };
  }, [reloadPreview]);

  const open = preview.status === 'ready' && !preview.preview.cancelled && !preview.preview.departed;
  const canSubmit = open && validateReason(reason) === undefined && !submitting;

  async function submit() {
    if (!canSubmit || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const result = await cancelDeparture(planDateId, reason);
      notify(resultToast(result), RESULT_TOAST_MS);
      onCancelled();
    } catch (e) {
      setError(errorMessage(e));
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return {
    preview,
    reloadPreview: () => void reloadPreview(),
    reason,
    setReason,
    reasonError: touched ? validateReason(reason) : undefined,
    touchReason: () => setTouched(true),
    canSubmit,
    submitting,
    error,
    submit,
  };
}
