import ErrorAlert from '@/shared/ui/ErrorAlert';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { proseDate } from '@/shared/lib/format';
import { bogotaDate, type PlanDate } from '../model/plan';
import { refundCounts, refundStatusText, rejectedRefundsNotice } from '../model/departure-cancellation';
import type { PreviewState } from '../hooks/useDepartureCancellation';

/**
 * Lo que dice una fecha cancelada en «Fechas y cupos»: cuándo y por qué se canceló, cómo van sus reembolsos y, si
 * alguno quedó pendiente, «Reintentar reembolsos». Un rechazado no se arregla reintentando: dice qué hacer.
 */
export default function CancelledDateDetails({
  planDate,
  refunds,
  retrying,
  retryError,
  onRetry,
}: {
  planDate: Pick<PlanDate, 'fecha' | 'cancelada_at' | 'motivo_cancelacion'>;
  /** El estado de sus reembolsos (la vista previa de la fecha cancelada). */
  refunds: PreviewState;
  retrying: boolean;
  retryError?: string;
  onRetry: () => void;
}) {
  const counts = refunds.status === 'ready' ? refundCounts(refunds.preview.travelers) : null;
  const rejected = refunds.status === 'ready' ? rejectedRefundsNotice(refunds.preview.travelers) : null;
  const day = proseDate(planDate.fecha);

  return (
    <div className="mt-0.5 text-detail">
      {planDate.cancelada_at && (
        <p className="text-ink-2">Cancelada el {proseDate(bogotaDate(new Date(planDate.cancelada_at)))}</p>
      )}
      {planDate.motivo_cancelacion && <p className="text-ink-2">Motivo: {planDate.motivo_cancelacion}</p>}

      {refunds.status === 'loading' && <p className="mt-1 text-ink-2">Consultando los reembolsos…</p>}
      {refunds.status === 'error' && (
        <ErrorAlert className="mt-1">No pudimos consultar los reembolsos: {refunds.message}</ErrorAlert>
      )}
      {counts && <p className="mt-1 font-semibold text-ink">{refundStatusText(counts)}</p>}

      {rejected && (
        <p className="mt-1 flex items-start gap-2 font-semibold text-heliconia">
          <Icon path={ICONS.warning} className="mt-[3px] size-4 shrink-0" />
          <span>{rejected}</span>
        </p>
      )}

      {counts && counts.pending > 0 && (
        <button
          type="button"
          className="btn btn-secondary btn-sm mt-2"
          disabled={retrying}
          aria-label={retrying ? `Reintentando los reembolsos del ${day}` : `Reintentar reembolsos del ${day}`}
          onClick={onRetry}
        >
          {retrying ? 'Reintentando…' : 'Reintentar reembolsos'}
        </button>
      )}
      {retryError && <ErrorAlert className="mt-2">{retryError}</ErrorAlert>}
    </div>
  );
}
