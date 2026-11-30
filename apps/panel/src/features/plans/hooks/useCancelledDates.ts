import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import { cancelDeparture, departureCancellationPreview } from '../api/plans.api';
import { isCancelled, type Plan, type PlanDate } from '../model/plan';
import { RESULT_TOAST_MS, resultToast } from '../model/departure-cancellation';
import type { PreviewState } from './useDepartureCancellation';

/**
 * Las fechas canceladas de un plan en «Fechas y cupos»: consulta el estado de sus reembolsos (la vista previa de una
 * fecha cancelada trae el de cada reserva) y «Reintentar reembolsos» (la misma función, sin motivo). Tras un
 * reintento avisa con las cuentas nuevas y pide `onClose` para que la lista se recargue, como agregar o eliminar.
 */
export function useCancelledDates(
  plan: Plan,
  onClose: () => void,
): {
  /** Por id de la fecha cancelada. */
  refunds: Record<string, PreviewState>;
  /** La fecha que se está reintentando (una a la vez). */
  retrying: string | null;
  /** El error del último reintento de cada fecha. */
  retryErrors: Record<string, string>;
  retry: (planDate: PlanDate) => Promise<void>;
} {
  const [refunds, setRefunds] = useState<Record<string, PreviewState>>({});
  const [retrying, setRetrying] = useState<string | null>(null);
  const [retryErrors, setRetryErrors] = useState<Record<string, string>>({});
  const retryingRef = useRef<string | null>(null);

  // Las ids como texto: el efecto corre de nuevo solo si cambia qué fechas están canceladas, no en cada dibujo.
  const cancelledIds = plan.plan_dates
    .filter(isCancelled)
    .map((d) => d.id)
    .join(' ');

  useEffect(() => {
    const ids = cancelledIds ? cancelledIds.split(' ') : [];
    let alive = true;
    setRefunds(Object.fromEntries(ids.map((id) => [id, { status: 'loading' } as PreviewState])));
    for (const id of ids) {
      departureCancellationPreview(id).then(
        (preview) => alive && setRefunds((r) => ({ ...r, [id]: { status: 'ready', preview } })),
        (e: unknown) => alive && setRefunds((r) => ({ ...r, [id]: { status: 'error', message: errorMessage(e) } })),
      );
    }
    return () => {
      alive = false;
    };
  }, [cancelledIds]);

  async function retry(planDate: PlanDate) {
    if (retryingRef.current) return;
    retryingRef.current = planDate.id;
    setRetrying(planDate.id);
    setRetryErrors((errors) => {
      const next = { ...errors };
      delete next[planDate.id];
      return next;
    });
    try {
      const result = await cancelDeparture(planDate.id, null);
      notify(resultToast(result), RESULT_TOAST_MS);
      onClose();
    } catch (e) {
      setRetryErrors((errors) => ({ ...errors, [planDate.id]: errorMessage(e) }));
      retryingRef.current = null;
      setRetrying(null);
    }
  }

  return { refunds, retrying, retryErrors, retry };
}
