import ErrorAlert from '@/shared/ui/ErrorAlert';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { proseDate } from '@/shared/lib/format';
import { bogotaDate, type PlanDate } from '../model/plan';
import { refundCounts, refundStatusText, rejectedRefundsNotice } from '../model/departure-cancellation';
import type { PreviewState } from '../hooks/useDepartureCancellation';

/**
 * El detalle de una fecha cancelada en «Fechas y cupos» (se despliega bajo su fila): por qué se canceló, cómo van sus
 * reembolsos y, si alguno quedó pendiente, «Reintentar reembolsos». Un rechazado no se arregla reintentando: dice qué
 * hacer. Cierra con cuándo se canceló y que ya no se edita ni se elimina.
 */
export default function CancelledDateDetails({
  id,
  planDate,
  refunds,
  retrying,
  retryError,
  onRetry,
}: {
  /** Para el `aria-controls` de «Ver detalle». */
  id?: string;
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
    <div id={id} className="mb-3 flex flex-col gap-3 rounded-leaf-sm bg-heliconia-bg px-4 py-3.5 md:ml-19">
      {planDate.motivo_cancelacion && (
        <div>
          <p className="text-detail font-bold text-heliconia">Motivo de la cancelación</p>{' '}
          <p className="text-ink">{planDate.motivo_cancelacion}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {refunds.status === 'loading' && <p className="text-detail text-ink-2">Consultando los reembolsos…</p>}
          {refunds.status === 'error' && <ErrorAlert>No pudimos consultar los reembolsos: {refunds.message}</ErrorAlert>}
          {counts && <p className="font-semibold text-ink">{refundStatusText(counts)}</p>}
        </div>
        {counts && counts.pending > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={retrying}
            aria-label={retrying ? `Reintentando los reembolsos del ${day}` : `Reintentar reembolsos del ${day}`}
            onClick={onRetry}
          >
            <Icon path={ICONS.refresh} className="size-4" />
            {retrying ? 'Reintentando…' : 'Reintentar reembolsos'}
          </button>
        )}
      </div>

      {rejected && (
        <p className="flex items-start gap-2 text-detail font-semibold text-heliconia">
          <Icon path={ICONS.warning} className="mt-0.5 size-4 shrink-0" />
          <span>{rejected}</span>
        </p>
      )}
      {retryError && <ErrorAlert className="text-detail">{retryError}</ErrorAlert>}

      <p className="text-note text-ink-2">
        {planDate.cancelada_at && <>Cancelada el {proseDate(bogotaDate(new Date(planDate.cancelada_at)))}. </>}
        Una salida cancelada no se puede editar ni eliminar.
      </p>
    </div>
  );
}
