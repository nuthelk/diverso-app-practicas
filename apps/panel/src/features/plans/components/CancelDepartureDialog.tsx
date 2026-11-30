import { useId } from 'react';
import Dialog from '@/shared/ui/Dialog';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Field from '@/shared/ui/Field';
import Notice from '@/shared/ui/Notice';
import Spinner from '@/shared/ui/Spinner';
import { cop, plural, proseDate } from '@/shared/lib/format';
import type { Plan, PlanDate } from '../model/plan';
import { shortTime } from '../model/policy';
import {
  advanceNotice,
  cancellationSummary,
  reasonCounter,
  REASON_MAX_LENGTH,
  REASON_MIN_LENGTH,
} from '../model/departure-cancellation';
import { useDepartureCancellation } from '../hooks/useDepartureCancellation';

/**
 * «Cancelar salida» (D-e): un diálogo de alerta sobre «Fechas y cupos». Muestra a quién afecta (nombre corto,
 * personas, lo pagado), cuánto se devuelve y el anticipo que se descontará, pide el motivo que verán los viajeros y
 * confirma con el botón urgente. El foco empieza en «Volver», nunca en la acción que no se deshace.
 */
export default function CancelDepartureDialog({
  plan,
  planDate,
  onClose,
  onCancelled,
}: {
  plan: Pick<Plan, 'titulo' | 'hora_salida'>;
  planDate: Pick<PlanDate, 'id' | 'fecha'>;
  onClose: () => void;
  /** La salida quedó cancelada (el toast ya avisó): quien lo usa cierra y recarga. */
  onCancelled: () => void;
}) {
  const c = useDepartureCancellation(planDate.id, onCancelled);
  const uid = useId();
  const listTitleId = `${uid}-travelers`;
  const counterId = `${uid}-counter`;
  const ready = c.preview.status === 'ready' ? c.preview.preview : null;
  const advance = ready && advanceNotice(ready);

  return (
    <Dialog
      open
      role="alertdialog"
      title={`Cancelar la salida del ${proseDate(planDate.fecha)}`}
      description={
        `${plan.titulo} · sale a las ${shortTime(plan.hora_salida)}. Se cancelan todas sus reservas, se devuelve lo pagado ` +
        'y la fecha deja de venderse. No se puede deshacer.'
      }
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" data-autofocus="" onClick={onClose}>
            Volver
          </button>{' '}
          <button type="button" className="btn btn-urgent" disabled={!c.canSubmit} onClick={() => void c.submit()}>
            {c.submitting ? (
              <>
                <Spinner className="size-4 motion-reduce:animate-none" />
                Cancelando…
              </>
            ) : (
              'Cancelar salida'
            )}
          </button>
        </>
      }
    >
      {c.preview.status === 'loading' && (
        <p className="flex items-center gap-2 text-ink-2" role="status">
          <Spinner className="size-5 motion-reduce:animate-none" /> Buscando las reservas de esta salida…
        </p>
      )}

      {c.preview.status === 'error' && (
        <>
          <ErrorAlert>No pudimos cargar las reservas de esta salida: {c.preview.message}</ErrorAlert>
          <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={c.reloadPreview}>
            Reintentar
          </button>
        </>
      )}

      {ready?.cancelled && (
        <Notice tone="info">Esta salida ya está cancelada. Cierra y vuelve a abrir «Fechas y cupos» para ver sus reembolsos.</Notice>
      )}

      {ready && !ready.cancelled && ready.departed && <Notice>Esta salida ya partió: no se puede cancelar.</Notice>}

      {ready && !ready.cancelled && !ready.departed && (
        <>
          {ready.travelers.length > 0 && (
            <>
              <h3 id={listTitleId} className="section-label">
                Reservas que se cancelan
              </h3>
              <ul className="mt-1" aria-labelledby={listTitleId}>
                {ready.travelers.map((t) => (
                  <li key={t.code} className="flex flex-wrap items-baseline gap-x-3 border-t border-line py-2 first:border-t-0">
                    <span className="min-w-0 flex-1 font-semibold">{t.shortName}</span>{' '}
                    <span className="text-detail text-ink-2">
                      {t.pax} {plural(t.pax, 'persona', 'personas')}
                    </span>{' '}
                    <span className="text-detail">
                      {t.amountPaid > 0 ? (
                        <>
                          Pagó <span className="figure">{cop(t.amountPaid)}</span>
                        </>
                      ) : (
                        <span className="text-ink-2">Sin pagar</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="mt-3 font-semibold">{cancellationSummary(ready)}</p>

          {advance && (
            <div className="mt-3">
              <Notice tone="info">{advance}</Notice>
            </div>
          )}

          <Field
            className="mt-4"
            label="Motivo (lo verán los viajeros)"
            help={`Lo verán los viajeros en la app, junto a su reembolso. De ${REASON_MIN_LENGTH} a ${REASON_MAX_LENGTH} caracteres.`}
            error={c.reasonError}
            control={(attrs) => (
              <textarea
                {...attrs}
                aria-describedby={[attrs['aria-describedby'], counterId].filter(Boolean).join(' ')}
                rows={3}
                required
                maxLength={REASON_MAX_LENGTH}
                value={c.reason}
                onChange={(e) => c.setReason(e.target.value)}
                onBlur={c.touchReason}
                className="field resize-none"
                placeholder="Ej.: el río está crecido y no es seguro navegarlo."
              ></textarea>
            )}
          />
          <p id={counterId} className="mt-1 text-right text-detail text-ink-2">
            <span className="figure">{reasonCounter(c.reason)}</span>
          </p>

          {c.error && <ErrorAlert className="mt-3">{c.error}</ErrorAlert>}
        </>
      )}
    </Dialog>
  );
}
